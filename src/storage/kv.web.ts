// Web : localStorage, avec les mêmes clés que l'ancien index.html (une partie en cours est reprise).
export function kvGet<T>(k: string, def: T): T {
  try { const s = localStorage.getItem(k); const v = s == null ? null : JSON.parse(s); return v == null ? def : v; } catch { return def; }
}
export function kvSet(k: string, v: unknown): void {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
}
export const secretGet = kvGet;
export const secretSet = kvSet;
