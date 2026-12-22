// Sudok — API en ligne (Cloudflare Worker + base D1)
//
// Liaisons à configurer dans le tableau de bord du Worker :
//   DB              base D1 (tables : voir schema.sql)
//   DAILY_SECRET    secret : rend la grille du jour imprévisible tant qu'on n'a pas lancé son essai
//   INVITE_CODE     secret, facultatif : code à donner pour créer un pseudo (absent = inscription libre)
//   ALLOWED_ORIGIN  variable, facultative : site autorisé, ex. https://pseudo.github.io
//                   (plusieurs séparés par des virgules ; absent = tous les sites)
//
// Routes (toutes en JSON, préfixe /api) :
//   GET  /                                         -> { ok, date, invite, token }   (token : proposé pour /register)
//   POST /register        { name, invite, token }  -> { name, token }
//   GET  /me              (jeton)                  -> { name, date, daily }
//   GET  /daily[?date=]                            -> { date, level, entries }
//   POST /daily/start     (jeton)                  -> { date, level, seed, startedAt, now }
//   POST /daily/finish    (jeton) { date, won, grid, genMs, mistakes, timeMs } -> { timeMs, rank, total }
//   POST /game/start      (jeton) { level }        -> { id }
//   POST /game/finish     (jeton) { id, timeMs, grid } -> { best, rank }
//   GET  /leaderboard?level=easy|medium|hard|expert       -> { level, entries }
//   POST /account/delete  (jeton) { name }         -> { deleted: true }   (efface le joueur et tous ses résultats)
// Le jeton est envoyé dans l'en-tête « Authorization: Bearer <jeton> ».
//
// Sécurité (détail dans server/README.md, « Protections ») :
//   - jeton aléatoire de 256 bits, seul son SHA-256 est stocké ;
//   - toutes les requêtes SQL sont préparées (bind), jamais de texte concaténé ;
//   - temps mesurés ou bornés par le serveur, temps planchers par niveau, une seule fin par partie ;
//   - quotas en base (inscriptions, parties) + limiteur en mémoire (rafales) ;
//   - corps limité à 4 Ko, JSON obligatoire, origine contrôlée, en-têtes de sécurité.

const LEVELS = ['easy', 'medium', 'hard', 'expert'];
const TZ = 'Europe/Paris';
const MAX_GEN_MS = 15000;          // part maximale du chrono attribuée à la génération de la grille
const MAX_TIME_MS = 24 * 3600 * 1000;
const LATE_MS = 10000;             // écart à partir duquel un résultat du jour est « envoyé en retard »
const CLOCK_SLACK_MS = 5000;       // marge entre le chrono du navigateur et l'horloge du serveur
// Temps en dessous desquels une grille ne peut pas avoir été résolue à la main.
export const MIN_TIME_MS = { easy: 60000, medium: 120000, hard: 180000, expert: 240000 };

// Quotas (comptés en base : valables même si les requêtes arrivent sur plusieurs serveurs)
const MAX_PLAYERS = 300;           // pseudos au total
const REG_PER_HOUR = 30;           // nouveaux pseudos par heure, tous réseaux confondus
const GAMES_PER_HOUR = 30;         // parties classées lancées par joueur et par heure
const MAX_BODY = 4096;             // taille maximale d'un corps de requête (octets)

// Limiteur en mémoire (par instance du Worker) : coupe les rafales d'un script.
// Les joueurs partagent la même adresse IP : la limite par IP est volontairement haute.
const RATE = {
  ip:     { max: 300, windowMs: 60000 },   // toutes requêtes, par IP
  token:  { max: 60,  windowMs: 60000 },   // requêtes authentifiées, par joueur
  regIp:  { max: 10,  windowMs: 600000 }   // tentatives d'inscription, par IP (devine-code)
};
const PUBLIC_CACHE_MS = 10000;     // classements gardés 10 s en mémoire

// Toutes les requêtes SQL du Worker (regroupées ici pour être faciles à relire).
export const Q = {
  playerByKey:   'SELECT id FROM players WHERE name_key = ?',
  insertPlayer:  'INSERT INTO players (name, name_key, token_hash, created_at) VALUES (?, ?, ?, ?)',
  playerByToken: 'SELECT id, name, name_key FROM players WHERE token_hash = ?',
  playerRekey:   'UPDATE players SET name_key = ? WHERE id = ?',
  playersSince:  'SELECT COUNT(*) AS n FROM players WHERE created_at > ?',
  playersTotal:  'SELECT COUNT(*) AS n FROM players',
  dailyGet:      'SELECT level, status, started_at, time_ms, mistakes FROM daily WHERE player_id = ? AND date = ?',
  dailyInsert:   'INSERT INTO daily (player_id, date, level, started_at) VALUES (?, ?, ?, ?)',
  dailyFinish:   "UPDATE daily SET status = ?, finished_at = ?, time_ms = ?, mistakes = ? WHERE player_id = ? AND date = ? AND status = 'started'",
  dailyBoard:    "SELECT p.name, d.status, d.time_ms, d.mistakes FROM daily d JOIN players p ON p.id = d.player_id WHERE d.date = ? AND d.status <> 'started' ORDER BY d.status = 'won' DESC, d.time_ms ASC LIMIT 200",
  dailyRank:     "SELECT COUNT(*) AS n FROM daily WHERE date = ? AND status = 'won' AND time_ms < ?",
  dailyCount:    "SELECT COUNT(*) AS n FROM daily WHERE date = ? AND status = 'won'",
  gameInsert:    'INSERT INTO games (player_id, level, started_at) VALUES (?, ?, ?) RETURNING id',
  gameGet:       'SELECT level, status, started_at FROM games WHERE id = ? AND player_id = ?',
  gameFinish:    "UPDATE games SET status = 'won', finished_at = ?, time_ms = ? WHERE id = ? AND player_id = ? AND status = 'started'",
  gamesSince:    'SELECT COUNT(*) AS n FROM games WHERE player_id = ? AND started_at > ?',
  gamesPurge:    "DELETE FROM games WHERE player_id = ? AND status = 'started' AND started_at < ?",
  gameBest:      "SELECT MIN(time_ms) AS best FROM games WHERE player_id = ? AND level = ? AND status = 'won'",
  gameRank:      "SELECT COUNT(*) AS n FROM (SELECT MIN(time_ms) AS t FROM games WHERE level = ? AND status = 'won' GROUP BY player_id) WHERE t < ?",
  gameBoard:     "SELECT p.name, MIN(g.time_ms) AS time_ms, COUNT(*) AS games FROM games g JOIN players p ON p.id = g.player_id WHERE g.level = ? AND g.status = 'won' GROUP BY g.player_id ORDER BY time_ms ASC LIMIT 50",
  deleteGames:   'DELETE FROM games WHERE player_id = ?',
  deleteDaily:   'DELETE FROM daily WHERE player_id = ?',
  deletePlayer:  'DELETE FROM players WHERE id = ?'
};

class HttpError extends Error {
  constructor(status, message, headers) { super(message); this.status = status; this.headers = headers; }
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    let res;
    try {
      checkOrigin(request, env);
      if (request.method === 'OPTIONS') {
        res = new Response(null, { status: 204 });
      } else {
        limit('ip', clientIp(request));
        res = await route(request, env);
      }
    } catch (e) {
      if (!(e instanceof HttpError)) console.error(e);
      res = json({ error: e instanceof HttpError ? e.message : 'Erreur du serveur' }, e instanceof HttpError ? e.status : 500);
      if (e.headers) for (const [k, v] of Object.entries(e.headers)) res.headers.set(k, v);
    }
    for (const [k, v] of Object.entries({ ...cors, ...SECURITY_HEADERS })) res.headers.set(k, v);
    return res;
  }
};

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const m = request.method;
  if (m === 'POST' && path === '/api/register') return register(request, env);
  if (m === 'GET' && path === '/api/me') return me(request, env);
  if (m === 'GET' && path === '/api/daily') return cached(url, () => dailyBoard(url, env));
  if (m === 'POST' && path === '/api/daily/start') return dailyStart(request, env);
  if (m === 'POST' && path === '/api/daily/finish') return dailyFinish(request, env);
  if (m === 'POST' && path === '/api/game/start') return gameStart(request, env);
  if (m === 'POST' && path === '/api/game/finish') return gameFinish(request, env);
  if (m === 'GET' && path === '/api/leaderboard') return cached(url, () => leaderboard(url, env));
  if (m === 'POST' && path === '/api/account/delete') return deleteAccount(request, env);
  if (m === 'GET' && (path === '' || path === '/api')) return json({ ok: true, date: today(), invite: !!env.INVITE_CODE, token: randomHex(32) });
  throw new HttpError(404, 'Route inconnue');
}

/* ---------- joueurs ---------- */

const TOKEN_RE = /^[0-9a-f]{64}$/;

// Pseudo affiché : lettres latines (accents français compris), chiffres, espace, _ . -
// Les alphabets non latins sont refusés : ils permettraient d'imiter un pseudo (« а » cyrillique = « a »).
const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9 _.\-]{2,16}$/;

export function cleanName(raw) {
  const name = (typeof raw === 'string' ? raw : '').normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (!NAME_RE.test(name) || !/[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]/.test(name)) {
    throw new HttpError(400, 'Pseudo invalide : 2 à 16 caractères (lettres, chiffres, espace, _ . -).');
  }
  return name;
}

// Clé d'unicité : deux pseudos qui se ressemblent à l'œil ont la même clé
// (casse, accents, séparateurs, I/l/1, O/0). « Alice », « AIice », « alice_ » et « Alicé » sont le même joueur.
export function nameKey(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/ø/g, 'o')
    .replace(/[ _.\-]/g, '').replace(/[1i]/g, 'l').replace(/0/g, 'o');
}

async function register(request, env) {
  const ip = clientIp(request);
  limit('regIp', ip);
  const body = await readJson(request);
  if (env.INVITE_CODE && !(await sameSecret(String(body.invite || '').trim(), String(env.INVITE_CODE).trim()))) {
    throw new HttpError(403, 'Code d\'invitation incorrect.');
  }
  const name = cleanName(body.name);
  const key = nameKey(name);
  // L'app renvoie le jeton proposé par « GET / » à chaque essai du même pseudo. Si la première réponse s'est perdue,
  // le compte existe déjà avec ce jeton : on le rend au lieu de dire que le pseudo est pris.
  const proposed = typeof body.token === 'string' && TOKEN_RE.test(body.token) ? body.token : null;
  if (proposed) {
    const mine = await env.DB.prepare(Q.playerByToken).bind(await sha256(proposed)).first();
    if (mine && nameKey(mine.name) === key) return json({ name: mine.name, token: proposed });
  }
  if (await env.DB.prepare(Q.playerByKey).bind(key).first()) throw new HttpError(409, 'Ce pseudo (ou un pseudo trop ressemblant) est déjà pris.');
  const now = Date.now();
  if ((await env.DB.prepare(Q.playersTotal).first()).n >= MAX_PLAYERS) throw new HttpError(403, 'Nombre maximal de joueurs atteint.');
  if ((await env.DB.prepare(Q.playersSince).bind(now - 3600000).first()).n >= REG_PER_HOUR) {
    throw new HttpError(429, 'Trop d\'inscriptions en ce moment, réessaie dans une heure.', { 'Retry-After': '3600' });
  }
  const token = proposed || randomHex(32);
  try {
    await env.DB.prepare(Q.insertPlayer).bind(name, key, await sha256(token), now).run();
  } catch (e) {
    throw new HttpError(409, 'Ce pseudo (ou un pseudo trop ressemblant) est déjà pris.');
  }
  return json({ name, token }, 201);
}

async function auth(request, env) {
  const h = request.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!TOKEN_RE.test(token)) throw new HttpError(401, 'Joueur inconnu : choisis un pseudo.');
  const hash = await sha256(token);
  limit('token', hash);
  const p = await env.DB.prepare(Q.playerByToken).bind(hash).first();
  if (!p) throw new HttpError(401, 'Joueur inconnu : choisis un pseudo.');
  // Joueur inscrit avant la clé anti-sosie : sa clé est mise à jour à sa première visite.
  const key = nameKey(p.name);
  if (p.name_key !== key) { try { await env.DB.prepare(Q.playerRekey).bind(key, p.id).run(); } catch (e) {} }
  return p;
}

async function me(request, env) {
  const p = await auth(request, env);
  const date = today();
  const row = await env.DB.prepare(Q.dailyGet).bind(p.id, date).first();
  const { level } = await dailyParams(env, date);
  return json({ name: p.name, date, daily: { level, ...dailyState(row) } });
}

// Suppression du compte : le joueur (jeton) efface son pseudo et tous ses résultats.
// Le corps doit redonner le pseudo : une requête envoyée par erreur ne supprime rien.
// Les résultats sont effacés explicitement (sans compter sur ON DELETE CASCADE), le joueur en dernier.
async function deleteAccount(request, env) {
  const p = await auth(request, env);
  const body = await readJson(request);
  if (typeof body.name !== 'string' || body.name.normalize('NFKC').trim() !== p.name) {
    throw new HttpError(400, 'Confirmation invalide.');
  }
  await env.DB.prepare(Q.deleteGames).bind(p.id).run();
  await env.DB.prepare(Q.deleteDaily).bind(p.id).run();
  await env.DB.prepare(Q.deletePlayer).bind(p.id).run();
  clearCache();
  return json({ deleted: true });
}

/* ---------- grille du jour ---------- */

async function dailyBoard(url, env) {
  const t = today();
  let date = url.searchParams.get('date') || t;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > t) throw new HttpError(400, 'Date invalide.');
  const { level } = await dailyParams(env, date);
  const { results } = await env.DB.prepare(Q.dailyBoard).bind(date).all();
  const entries = results.map(r => ({ name: r.name, status: r.status, timeMs: r.time_ms, mistakes: r.mistakes }));
  return json({ date, level, entries });
}

async function dailyStart(request, env) {
  const p = await auth(request, env);
  const date = today();
  const { level, seed } = await dailyParams(env, date);
  let row = await env.DB.prepare(Q.dailyGet).bind(p.id, date).first();
  if (row && row.status !== 'started') {
    throw new HttpError(409, 'Tu as déjà joué la grille du jour. Reviens demain !');
  }
  if (!row) {
    const now = Date.now();
    try {
      await env.DB.prepare(Q.dailyInsert).bind(p.id, date, level, now).run();
      row = { started_at: now };
    } catch (e) {
      // deux clics simultanés : l'essai existe déjà, on le reprend
      row = await env.DB.prepare(Q.dailyGet).bind(p.id, date).first();
      if (!row || row.status !== 'started') throw new HttpError(409, 'Tu as déjà joué la grille du jour. Reviens demain !');
    }
  }
  // Un essai déjà commencé (rechargement de la page) reprend la même grille, au niveau enregistré
  // au départ (utile si la règle de tirage du niveau change en cours de journée) : le chrono continue.
  return json({ date, level: row.level || level, seed, startedAt: row.started_at, now: Date.now() });
}

async function dailyFinish(request, env) {
  const p = await auth(request, env);
  const body = await readJson(request);
  const date = String(body.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Date invalide.');
  const row = await env.DB.prepare(Q.dailyGet).bind(p.id, date).first();
  if (!row) throw new HttpError(404, 'Aucun essai commencé pour cette grille.');
  if (row.status !== 'started') throw new HttpError(409, 'Cet essai est déjà terminé.');
  const won = body.won === true;
  if (won && !isSolvedGrid(body.grid)) throw new HttpError(400, 'Grille incorrecte.');
  const now = Date.now();
  // Le temps vient de l'horloge du serveur ; le navigateur ne peut que déclarer
  // la durée de génération, plafonnée à 15 s.
  const genMs = Math.min(MAX_GEN_MS, Math.max(0, Number(body.genMs) || 0));
  let timeMs = Math.max(0, now - row.started_at - genMs);
  // Résultat envoyé en retard (réseau coupé à la fin) : on prend le temps affiché par l'app, jamais sous le plancher
  // du niveau ni au-dessus du temps écoulé. Même règle que pour les parties classiques.
  const floor = MIN_TIME_MS[row.level] || MIN_TIME_MS.hard, shown = Math.round(Number(body.timeMs));
  if (shown >= floor && timeMs - shown > LATE_MS) timeMs = shown;
  if (won && timeMs < floor) throw new HttpError(400, 'Temps invalide.');
  const mistakes = Math.max(0, Math.min(3, Number(body.mistakes) | 0));
  const status = won ? 'won' : 'lost';
  const r = await env.DB.prepare(Q.dailyFinish).bind(status, now, timeMs, mistakes, p.id, date).run();
  if (!changed(r)) throw new HttpError(409, 'Cet essai est déjà terminé.');   // deux envois simultanés
  clearCache();
  if (!won) return json({ status, timeMs });
  const rank = (await env.DB.prepare(Q.dailyRank).bind(date, timeMs).first()).n + 1;
  const total = (await env.DB.prepare(Q.dailyCount).bind(date).first()).n;
  return json({ status, timeMs, rank, total });
}

// Niveau et graine du jour : HMAC-SHA256(DAILY_SECRET, date).
// La graine est la même pour tout le monde, impossible à deviner sans le secret.
const DAILY_LEVEL = 'medium';      // grille du jour : toujours Medium
async function dailyParams(env, date) {
  if (!env.DAILY_SECRET) throw new HttpError(500, 'DAILY_SECRET manquant dans la configuration du Worker.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.DAILY_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('daily:' + date)));
  const level = DAILY_LEVEL;
  const seed = ((b[1] << 24) | (b[2] << 16) | (b[3] << 8) | b[4]) >>> 0;
  return { level, seed };
}

function dailyState(row) {
  if (!row) return { status: 'none' };
  return { status: row.status, startedAt: row.started_at, timeMs: row.time_ms, mistakes: row.mistakes };
}

/* ---------- parties classiques ---------- */

// Le serveur ouvre la partie et note l'heure : un temps ne peut être envoyé que pour une
// partie ouverte, une seule fois, et jamais plus court que le temps réellement écoulé.
async function gameStart(request, env) {
  const p = await auth(request, env);
  const body = await readJson(request);
  const level = String(body.level || '');
  if (!LEVELS.includes(level)) throw new HttpError(400, 'Niveau inconnu.');
  const now = Date.now();
  await env.DB.prepare(Q.gamesPurge).bind(p.id, now - MAX_TIME_MS).run();   // parties abandonnées
  if ((await env.DB.prepare(Q.gamesSince).bind(p.id, now - 3600000).first()).n >= GAMES_PER_HOUR) {
    throw new HttpError(429, 'Trop de parties lancées en une heure : celle-ci ne sera pas classée.', { 'Retry-After': '600' });
  }
  const row = await env.DB.prepare(Q.gameInsert).bind(p.id, level, now).first();
  return json({ id: row.id }, 201);
}

async function gameFinish(request, env) {
  const p = await auth(request, env);
  const body = await readJson(request);
  const id = Number(body.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'Partie inconnue.');
  // id ET joueur : impossible de terminer la partie d'un autre en changeant le numéro
  const game = await env.DB.prepare(Q.gameGet).bind(id, p.id).first();
  if (!game) throw new HttpError(404, 'Partie inconnue.');
  if (game.status !== 'started') throw new HttpError(409, 'Temps déjà envoyé pour cette partie.');
  const now = Date.now();
  const elapsed = now - game.started_at;
  if (elapsed > MAX_TIME_MS) throw new HttpError(400, 'Partie expirée.');
  // Le chrono du navigateur (pauses déduites) ne peut pas dépasser le temps écoulé côté serveur,
  // ni descendre sous le plancher du niveau.
  const timeMs = Math.round(Number(body.timeMs));
  if (!(timeMs >= MIN_TIME_MS[game.level] && timeMs <= elapsed + CLOCK_SLACK_MS)) throw new HttpError(400, 'Temps invalide.');
  if (!isSolvedGrid(body.grid)) throw new HttpError(400, 'Grille incorrecte.');
  const r = await env.DB.prepare(Q.gameFinish).bind(now, timeMs, id, p.id).run();
  if (!changed(r)) throw new HttpError(409, 'Temps déjà envoyé pour cette partie.');
  clearCache();
  const best = (await env.DB.prepare(Q.gameBest).bind(p.id, game.level).first()).best;
  const rank = (await env.DB.prepare(Q.gameRank).bind(game.level, best).first()).n + 1;
  return json({ best, rank });
}

async function leaderboard(url, env) {
  const level = url.searchParams.get('level') || '';
  if (!LEVELS.includes(level)) throw new HttpError(400, 'Niveau inconnu.');
  const { results } = await env.DB.prepare(Q.gameBoard).bind(level).all();
  return json({ level, entries: results.map(r => ({ name: r.name, timeMs: r.time_ms, games: r.games })) });
}

/* ---------- outils ---------- */

// Grille complète et valide (lignes, colonnes, blocs). Les cages ne sont pas vérifiables ici :
// le serveur ne connaît pas la grille générée dans le navigateur.
export function isSolvedGrid(g) {
  if (!Array.isArray(g) || g.length !== 81) return false;
  if (!g.every(v => Number.isInteger(v) && v >= 1 && v <= 9)) return false;
  for (let u = 0; u < 9; u++) {
    let r = 0, c = 0, b = 0;
    for (let k = 0; k < 9; k++) {
      r |= 1 << g[u * 9 + k];
      c |= 1 << g[k * 9 + u];
      b |= 1 << g[(((u / 3) | 0) * 3 + ((k / 3) | 0)) * 9 + (u % 3) * 3 + (k % 3)];
    }
    if (r !== 1022 || c !== 1022 || b !== 1022) return false;
  }
  return true;
}

export function today(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',                              // une réponse JSON n'est jamais exécutée
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store'
};

// Une origine n'a jamais de chemin : « https://moi.github.io/killer-sudoku/ » est ramené à « https://moi.github.io ».
function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGIN || '*').split(',').map(s => s.trim()).filter(Boolean)
    .map(s => { if (s === '*') return s; try { return new URL(s).origin; } catch (e) { return s.replace(/\/+$/, ''); } });
}

function corsHeaders(request, env) {
  const allowed = allowedOrigins(env);
  const origin = request.headers.get('Origin') || '';
  const allow = allowed.includes('*') ? '*' : (allowed.includes(origin) ? origin : allowed[0]);
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

// Un navigateur envoie toujours l'en-tête Origin sur un appel venant d'un autre site :
// si ALLOWED_ORIGIN est réglé, les autres sites sont refusés avant tout traitement.
function checkOrigin(request, env) {
  const allowed = allowedOrigins(env);
  const origin = request.headers.get('Origin');
  if (origin && !allowed.includes('*') && !allowed.includes(origin)) throw new HttpError(403, 'Origine non autorisée.');
}

// Corps : JSON obligatoire (un formulaire HTML d'un autre site ne peut pas en envoyer sans
// autorisation CORS), 4 Ko au plus, lu en texte pour ne jamais charger plus que la limite.
async function readJson(request) {
  const type = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!type.startsWith('application/json')) throw new HttpError(415, 'Requête invalide (JSON attendu).');
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) throw new HttpError(413, 'Requête trop grosse.');
  const text = await request.text();
  if (text.length > MAX_BODY) throw new HttpError(413, 'Requête trop grosse.');
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new HttpError(400, 'Requête invalide.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'Requête invalide.');
  return data;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

const changed = r => !r || !r.meta || r.meta.changes === undefined || r.meta.changes > 0;

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || 'local';
}

// Fenêtre fixe par clé. En mémoire : chaque instance du Worker a son propre compteur,
// c'est un frein contre les boucles de requêtes, pas un compte exact (les quotas exacts sont en base).
const hits = new Map();
export function limit(kind, key) {
  const { max, windowMs } = RATE[kind];
  const now = Date.now(), k = kind + ':' + key;
  let h = hits.get(k);
  if (!h || now - h.start >= windowMs) {
    if (hits.size > 5000) for (const [kk, v] of hits) if (now - v.start >= 600000) hits.delete(kk);
    h = { start: now, n: 0 };
    hits.set(k, h);
  }
  if (++h.n > max) {
    const wait = Math.ceil((h.start + windowMs - now) / 1000);
    throw new HttpError(429, 'Trop de requêtes, patiente un peu.', { 'Retry-After': String(wait) });
  }
}

// Petit cache des classements publics : un script qui les recharge en boucle ne vide pas
// le quota de lectures D1. Vidé à chaque nouveau résultat enregistré par cette instance.
const cache = new Map();
async function cached(url, make) {
  const key = url.pathname + url.search, now = Date.now(), hit = cache.get(key);
  if (hit && now - hit.at < PUBLIC_CACHE_MS) return json(hit.data);
  const res = await make();
  if (res.status === 200) {
    if (cache.size > 200) cache.clear();
    cache.set(key, { at: now, data: await res.clone().json() });
  }
  return res;
}
export function clearCache() { cache.clear(); }
export function resetLimits() { hits.clear(); cache.clear(); }   // tests

// Comparaison à temps constant (des empreintes, pour avoir la même longueur).
async function sameSecret(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

function randomHex(n) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

async function sha256(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(d, x => x.toString(16).padStart(2, '0')).join('');
}
