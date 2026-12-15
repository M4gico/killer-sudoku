// Killer Sudoku — API en ligne (Cloudflare Worker + base D1)
//
// Liaisons à configurer dans le tableau de bord du Worker :
//   DB              base D1 (tables : voir schema.sql)
//   DAILY_SECRET    secret : rend la grille du jour imprévisible tant qu'on n'a pas lancé son essai
//   ALLOWED_ORIGIN  variable, facultative : site autorisé, ex. https://pseudo.github.io
//                   (plusieurs séparés par des virgules ; absent = tous les sites)
//
// Routes (toutes en JSON, préfixe /api) :
//   POST /register        { name }                 -> { name, token }
//   GET  /me              (jeton)                  -> { name, date, daily }
//   GET  /daily[?date=]                            -> { date, level, entries }
//   POST /daily/start     (jeton)                  -> { date, level, seed, startedAt, now }
//   POST /daily/finish    (jeton) { date, won, grid, genMs, mistakes } -> { timeMs, rank, total }
//   POST /score           (jeton) { level, timeMs, grid } -> { best, rank }
//   GET  /leaderboard?level=easy|medium|hard|expert       -> { level, entries }
// Le jeton est envoyé dans l'en-tête « Authorization: Bearer <jeton> ».

const LEVELS = ['easy', 'medium', 'hard', 'expert'];
const TZ = 'Europe/Paris';
const MAX_GEN_MS = 15000;          // part maximale du chrono attribuée à la génération de la grille
const MIN_TIME_MS = 5000;          // en dessous, le temps est jugé impossible
const MAX_TIME_MS = 24 * 3600 * 1000;

// Toutes les requêtes SQL du Worker (regroupées ici pour être faciles à relire).
export const Q = {
  playerByKey:   'SELECT id FROM players WHERE name_key = ?',
  insertPlayer:  'INSERT INTO players (name, name_key, token_hash, created_at) VALUES (?, ?, ?, ?)',
  playerByToken: 'SELECT id, name FROM players WHERE token_hash = ?',
  dailyGet:      'SELECT level, status, started_at, time_ms, mistakes FROM daily WHERE player_id = ? AND date = ?',
  dailyInsert:   'INSERT INTO daily (player_id, date, level, started_at) VALUES (?, ?, ?, ?)',
  dailyFinish:   "UPDATE daily SET status = ?, finished_at = ?, time_ms = ?, mistakes = ? WHERE player_id = ? AND date = ? AND status = 'started'",
  dailyBoard:    "SELECT p.name, d.status, d.time_ms, d.mistakes FROM daily d JOIN players p ON p.id = d.player_id WHERE d.date = ? AND d.status <> 'started' ORDER BY d.status = 'won' DESC, d.time_ms ASC",
  dailyRank:     "SELECT COUNT(*) AS n FROM daily WHERE date = ? AND status = 'won' AND time_ms < ?",
  dailyCount:    "SELECT COUNT(*) AS n FROM daily WHERE date = ? AND status = 'won'",
  scoreInsert:   'INSERT INTO scores (player_id, level, time_ms, created_at) VALUES (?, ?, ?, ?)',
  scoreBest:     'SELECT MIN(time_ms) AS best FROM scores WHERE player_id = ? AND level = ?',
  scoreRank:     'SELECT COUNT(*) AS n FROM (SELECT MIN(time_ms) AS t FROM scores WHERE level = ? GROUP BY player_id) WHERE t < ?',
  scoreBoard:    'SELECT p.name, MIN(s.time_ms) AS time_ms, COUNT(*) AS games FROM scores s JOIN players p ON p.id = s.player_id WHERE s.level = ? GROUP BY s.player_id ORDER BY time_ms ASC LIMIT 50'
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res;
    try {
      res = await route(request, env);
    } catch (e) {
      if (!(e instanceof HttpError)) console.error(e);
      res = json({ error: e instanceof HttpError ? e.message : 'Erreur du serveur' }, e instanceof HttpError ? e.status : 500);
    }
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  }
};

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const m = request.method;
  if (m === 'POST' && path === '/api/register') return register(request, env);
  if (m === 'GET' && path === '/api/me') return me(request, env);
  if (m === 'GET' && path === '/api/daily') return dailyBoard(url, env);
  if (m === 'POST' && path === '/api/daily/start') return dailyStart(request, env);
  if (m === 'POST' && path === '/api/daily/finish') return dailyFinish(request, env);
  if (m === 'POST' && path === '/api/score') return postScore(request, env);
  if (m === 'GET' && path === '/api/leaderboard') return leaderboard(url, env);
  if (m === 'GET' && (path === '' || path === '/api')) return json({ ok: true, date: today() });
  throw new HttpError(404, 'Route inconnue');
}

/* ---------- joueurs ---------- */

async function register(request, env) {
  const body = await readJson(request);
  const name = String(body.name || '').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L}\p{N} _.\-]{2,16}$/u.test(name)) {
    throw new HttpError(400, 'Pseudo invalide : 2 à 16 caractères (lettres, chiffres, espace, _ . -).');
  }
  const key = name.toLowerCase();
  if (await env.DB.prepare(Q.playerByKey).bind(key).first()) throw new HttpError(409, 'Ce pseudo est déjà pris.');
  const token = randomHex(32);
  try {
    await env.DB.prepare(Q.insertPlayer).bind(name, key, await sha256(token), Date.now()).run();
  } catch (e) {
    throw new HttpError(409, 'Ce pseudo est déjà pris.');
  }
  return json({ name, token }, 201);
}

async function auth(request, env) {
  const h = request.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!/^[0-9a-f]{64}$/.test(token)) throw new HttpError(401, 'Joueur inconnu : choisis un pseudo.');
  const p = await env.DB.prepare(Q.playerByToken).bind(await sha256(token)).first();
  if (!p) throw new HttpError(401, 'Joueur inconnu : choisis un pseudo.');
  return p;
}

async function me(request, env) {
  const p = await auth(request, env);
  const date = today();
  const row = await env.DB.prepare(Q.dailyGet).bind(p.id, date).first();
  const { level } = await dailyParams(env, date);
  return json({ name: p.name, date, daily: { level, ...dailyState(row) } });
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
  // Un essai déjà commencé (rechargement de la page) reprend la même grille : le chrono continue.
  return json({ date, level, seed, startedAt: row.started_at, now: Date.now() });
}

async function dailyFinish(request, env) {
  const p = await auth(request, env);
  const body = await readJson(request);
  const date = String(body.date || '');
  const row = await env.DB.prepare(Q.dailyGet).bind(p.id, date).first();
  if (!row) throw new HttpError(404, 'Aucun essai commencé pour cette grille.');
  if (row.status !== 'started') throw new HttpError(409, 'Cet essai est déjà terminé.');
  const won = body.won === true;
  if (won && !isSolvedGrid(body.grid)) throw new HttpError(400, 'Grille incorrecte.');
  const now = Date.now();
  const genMs = Math.min(MAX_GEN_MS, Math.max(0, Number(body.genMs) || 0));
  const timeMs = Math.max(0, now - row.started_at - genMs);
  if (won && timeMs < MIN_TIME_MS) throw new HttpError(400, 'Temps invalide.');
  const mistakes = Math.max(0, Math.min(99, Number(body.mistakes) | 0));
  const status = won ? 'won' : 'lost';
  await env.DB.prepare(Q.dailyFinish).bind(status, now, timeMs, mistakes, p.id, date).run();
  if (!won) return json({ status, timeMs });
  const rank = (await env.DB.prepare(Q.dailyRank).bind(date, timeMs).first()).n + 1;
  const total = (await env.DB.prepare(Q.dailyCount).bind(date).first()).n;
  return json({ status, timeMs, rank, total });
}

// Niveau et graine du jour : HMAC-SHA256(DAILY_SECRET, date).
// Le même pour tout le monde, impossible à deviner sans le secret.
async function dailyParams(env, date) {
  if (!env.DAILY_SECRET) throw new HttpError(500, 'DAILY_SECRET manquant dans la configuration du Worker.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.DAILY_SECRET),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('daily:' + date)));
  const level = (b[0] & 1) ? 'expert' : 'hard';
  const seed = ((b[1] << 24) | (b[2] << 16) | (b[3] << 8) | b[4]) >>> 0;
  return { level, seed };
}

function dailyState(row) {
  if (!row) return { status: 'none' };
  return { status: row.status, startedAt: row.started_at, timeMs: row.time_ms, mistakes: row.mistakes };
}

/* ---------- parties classiques ---------- */

async function postScore(request, env) {
  const p = await auth(request, env);
  const body = await readJson(request);
  const level = String(body.level || '');
  if (!LEVELS.includes(level)) throw new HttpError(400, 'Niveau inconnu.');
  const timeMs = Math.round(Number(body.timeMs));
  if (!(timeMs >= MIN_TIME_MS && timeMs <= MAX_TIME_MS)) throw new HttpError(400, 'Temps invalide.');
  if (!isSolvedGrid(body.grid)) throw new HttpError(400, 'Grille incorrecte.');
  await env.DB.prepare(Q.scoreInsert).bind(p.id, level, timeMs, Date.now()).run();
  const best = (await env.DB.prepare(Q.scoreBest).bind(p.id, level).first()).best;
  const rank = (await env.DB.prepare(Q.scoreRank).bind(level, best).first()).n + 1;
  return json({ best, rank }, 201);
}

async function leaderboard(url, env) {
  const level = url.searchParams.get('level') || '';
  if (!LEVELS.includes(level)) throw new HttpError(400, 'Niveau inconnu.');
  const { results } = await env.DB.prepare(Q.scoreBoard).bind(level).all();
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

function corsHeaders(request, env) {
  const allowed = String(env.ALLOWED_ORIGIN || '*').split(',').map(s => s.trim()).filter(Boolean);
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

async function readJson(request) {
  try { return (await request.json()) || {}; } catch (e) { throw new HttpError(400, 'Requête invalide.'); }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}

function randomHex(n) {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

async function sha256(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(d, x => x.toString(16).padStart(2, '0')).join('');
}
