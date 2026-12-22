// État d'une partie de killer sudoku et calculs d'affichage purs (sans interface).
// Même format que l'objet G de l'ancien index.html : une partie sauvegardée par le site se reprend telle quelle.
import { BO, CO, RO, UNITS } from '../sudoku/grid';
import type { Cage, KillerPuzzle, Level } from './types';

export const MAX_MISTAKES = 3;

export interface DailyInfo { date: string; startedAt: number; offset: number; genMs: number; sent: boolean }

export interface Game {
  level: Level;
  solution: number[];
  cages: Cage[];
  givens: number[];
  values: number[];
  notes: number[];       // masque de 9 bits par case
  hinted: number[];
  elapsed: number;       // secondes
  hints: number;
  mistakes: number;
  finished: boolean;
  lost: boolean;
  cageNotes: Record<number, string>;
  daily: DailyInfo | null;
  ranked?: number;       // numéro de partie classée donné par le serveur
  replayed?: boolean;    // grille recommencée : ni record ni classement
}

export function createGame(p: KillerPuzzle, daily?: DailyInfo | null): Game {
  return {
    level: p.level, solution: p.solution, cages: p.cages, givens: p.givens,
    values: p.givens.slice(), notes: new Array(81).fill(0), hinted: new Array(81).fill(0),
    elapsed: 0, hints: 0, mistakes: 0, finished: false, lost: false, cageNotes: {},
    daily: daily || null
  };
}

/** Partie sauvegardée valide (et non terminée) ? */
export function isResumable(s: unknown): s is Game {
  const g = s as Game | null;
  return !!(g && Array.isArray(g.solution) && g.solution.length === 81 && Array.isArray(g.cages) && !g.finished);
}

export function cageIndex(cages: Cage[]): Int16Array {
  const cageOf = new Int16Array(81).fill(-1);
  cages.forEach((cg, k) => cg.cells.forEach(i => (cageOf[i] = k)));
  return cageOf;
}

/** Couleur (0..4) de chaque cage, deux cages voisines évitant la même couleur. */
export function colorCages(cages: Cage[], cageOf: Int16Array): number[] {
  const n = cages.length, adj = Array.from({ length: n }, () => new Set<number>());
  for (let i = 0; i < 81; i++) {
    const r = RO[i], c = CO[i];
    if (c < 8 && cageOf[i] !== cageOf[i + 1]) { adj[cageOf[i]].add(cageOf[i + 1]); adj[cageOf[i + 1]].add(cageOf[i]); }
    if (r < 8 && cageOf[i] !== cageOf[i + 9]) { adj[cageOf[i]].add(cageOf[i + 9]); adj[cageOf[i + 9]].add(cageOf[i]); }
  }
  const col: number[] = new Array(n).fill(-1);
  const order = [...Array(n).keys()].sort((a, b) => adj[b].size - adj[a].size);
  for (const k of order) {
    const used: number[] = new Array(5).fill(0);
    adj[k].forEach(o => { if (col[o] >= 0) used[col[o]]++; });
    let c = used.findIndex(u => u === 0);
    if (c < 0) c = used.indexOf(Math.min(...used));
    col[k] = c;
  }
  return col;
}

/**
 * Tracé SVG des pointillés de cages pour une grille rows×cols (cases de S unités).
 * idOf[i] = numéro de cage de la case i, ou -1 si la case n'est dans aucune cage.
 */
export function cagePathD(rows: number, cols: number, idOf: ArrayLike<number>, S = 100, o = 8): string {
  let d = '';
  const same = (i: number, r2: number, c2: number) => r2 >= 0 && r2 < rows && c2 >= 0 && c2 < cols && idOf[i] === idOf[r2 * cols + c2];
  for (let i = 0; i < rows * cols; i++) {
    if (idOf[i] < 0) continue;
    const r = (i / cols) | 0, c = i % cols;
    const T = same(i, r - 1, c), B = same(i, r + 1, c), L = same(i, r, c - 1), R = same(i, r, c + 1);
    const TL = same(i, r - 1, c - 1), TR = same(i, r - 1, c + 1), BL = same(i, r + 1, c - 1), BR = same(i, r + 1, c + 1);
    const x0 = c * S, y0 = r * S, x1 = x0 + S, y1 = y0 + S;
    if (!T) { const xa = L ? (TL ? x0 - o : x0) : x0 + o, xb = R ? (TR ? x1 + o : x1) : x1 - o; d += `M${xa} ${y0 + o}H${xb}`; }
    if (!B) { const xa = L ? (BL ? x0 - o : x0) : x0 + o, xb = R ? (BR ? x1 + o : x1) : x1 - o; d += `M${xa} ${y1 - o}H${xb}`; }
    if (!L) { const ya = T ? (TL ? y0 - o : y0) : y0 + o, yb = B ? (BL ? y1 + o : y1) : y1 - o; d += `M${x0 + o} ${ya}V${yb}`; }
    if (!R) { const ya = T ? (TR ? y0 - o : y0) : y0 + o, yb = B ? (BR ? y1 + o : y1) : y1 - o; d += `M${x1 - o} ${ya}V${yb}`; }
  }
  return d;
}

/** Lignes fines et épaisses d'une grille 9×9 (viewBox 900). */
export function gridLines(): { thin: string; thick: string } {
  let thin = '', thick = '';
  for (let k = 1; k < 9; k++) {
    const p = k * 100;
    const seg = `M${p} 0V900M0 ${p}H900`;
    if (k % 3) thin += seg; else thick += seg;
  }
  return { thin, thick };
}

export function computeConflicts(g: Pick<Game, 'cages' | 'values'>) {
  const bad = new Set<number>(), badCage = new Set<number>(), doneCage = new Set<number>();
  const units = UNITS.concat(g.cages.map(c => c.cells));
  for (const U of units) {
    const seen: Record<number, number[]> = {};
    for (const i of U) { const v = g.values[i]; if (v) (seen[v] = seen[v] || []).push(i); }
    for (const v in seen) if (seen[v].length > 1) seen[v].forEach(i => bad.add(i));
  }
  g.cages.forEach((cg, k) => {
    let s = 0, f = 0;
    for (const i of cg.cells) if (g.values[i]) { s += g.values[i]; f++; }
    if (f === cg.cells.length) { if (s !== cg.sum) badCage.add(k); else doneCage.add(k); }
    else if (s >= cg.sum) badCage.add(k);
  });
  return { bad, badCage, doneCage };
}

export const isPeer = (i: number, j: number) => i !== j && (RO[i] === RO[j] || CO[i] === CO[j] || BO[i] === BO[j]);

export function fmtTime(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const pad = (x: number) => String(x).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
export const fmtMs = (ms: number) => fmtTime(Math.floor((ms || 0) / 1000));
export const rankTxt = (n: number) => n + (n === 1 ? 'er' : 'e');

/** Chrono de la grille du jour : calculé depuis l'heure de départ enregistrée par le serveur. */
export function dailyElapsed(g: Game | null): number {
  const d = g && g.daily;
  if (!d) return 0;
  return Math.max(0, Math.floor((Date.now() + (d.offset || 0) - d.startedAt - (d.genMs || 0)) / 1000));
}
