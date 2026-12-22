// Point d'entrée de l'API locale (wrangler.jsonc) : le vrai Worker, plus des routes de test pour les options de debug
// de l'app. Ne jamais le publier : la production n'utilise que worker.js.
//   POST /api/dev/login                      -> { name, token, best }   (compte LE_GOATT de seed.sql ; best : records en secondes)
//   POST /api/dev/daily  (jeton) { status }  -> { status }              (none : pas jouée | won | lost)
import worker, { clearCache, nameKey, Q } from './worker.js';

const GOATT_TOKEN = '0'.repeat(64);   // son SHA-256 est dans seed.sql
const DAILY_TIME_MS = 503000;         // temps de test d'une grille du jour réussie : 8:23

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Access-Control-Allow-Origin': '*' } });

async function login(env) {
  const p = await env.DB.prepare('SELECT id, name FROM players WHERE name_key = ? AND id < 0').bind(nameKey('LE_GOATT')).first();
  if (!p) return json({ error: 'Compte absent : lance « npm run api:seed ».' }, 404);
  const { results } = await env.DB.prepare("SELECT level, MIN(time_ms) AS t FROM games WHERE player_id = ? AND status = 'won' GROUP BY level").bind(p.id).all();
  return json({ name: p.name, token: GOATT_TOKEN, best: Object.fromEntries(results.map(r => [r.level, Math.floor(r.t / 1000)])) });
}

async function setDaily(request, env) {
  const { status } = await request.json();
  if (!['none', 'won', 'lost'].includes(status)) return json({ error: 'Statut inconnu.' }, 400);
  // le vrai Worker vérifie le jeton et donne la date et le niveau du jour
  const res = await worker.fetch(new Request(new URL('/api/me', request.url), { headers: { Authorization: request.headers.get('Authorization') || '' } }), env);
  const me = await res.json();
  if (!res.ok) return json(me, res.status);
  const { id } = await env.DB.prepare(Q.playerByKey).bind(nameKey(me.name)).first();
  if (status === 'none') await env.DB.prepare('DELETE FROM daily WHERE player_id = ? AND date = ?').bind(id, me.date).run();
  else {
    const now = Date.now();
    await env.DB.prepare('INSERT OR REPLACE INTO daily (player_id, date, level, started_at, finished_at, time_ms, mistakes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, me.date, me.daily.level, now - DAILY_TIME_MS, now, DAILY_TIME_MS, status === 'won' ? 1 : 3, status).run();
  }
  clearCache();
  return json({ status });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    try {
      if (request.method === 'POST' && path === '/api/dev/login') return await login(env);
      if (request.method === 'POST' && path === '/api/dev/daily') return await setDaily(request, env);
    } catch (e) {
      console.error(e);
      return json({ error: 'Erreur de l\'API de test : ' + e.message }, 500);
    }
    return worker.fetch(request, env);
  }
};
