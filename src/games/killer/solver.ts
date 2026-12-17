// Solveur de killer sudoku : compte les solutions (jusqu'à `limit`).
// Porté sans changement d'algorithme depuis l'ancien index.html (fonctions buildConstraints / solve de GEN).
import { BO, CO, COMBOS, POP, RO, UNITS } from '../sudoku/grid';
import type { Cage } from './types';

interface Constraint { cells: number[]; sum: number; distinct: boolean }

export interface SolveResult { count: number; sols: number[][]; aborted: boolean; nodes: number }

// Contraintes : 27 unités, cages, + cages virtuelles issues de la règle des 45 (innies / outies)
function buildConstraints(cages: Cage[]): Constraint[] {
  const cons: Constraint[] = [], seen = new Set<string>();
  const add = (cells: number[], sum: number, forceDistinct: boolean) => {
    if (!cells.length) return;
    const s = cells.slice().sort((a, b) => a - b), key = s.join(',');
    if (seen.has(key)) return;
    seen.add(key);
    const r = RO[s[0]], c = CO[s[0]], b = BO[s[0]];
    const distinct = forceDistinct || s.every(i => RO[i] === r) || s.every(i => CO[i] === c) || s.every(i => BO[i] === b);
    cons.push({ cells: s, sum, distinct });
  };
  for (const U of UNITS) add(U, 45, true);
  for (const cg of cages) add(cg.cells, cg.sum, true);
  const regions: number[][] = [];
  for (let a = 0; a < 9; a++) for (let len = 1; len <= 3 && a + len <= 9; len++) {
    const rows: number[] = [], cols: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (RO[i] >= a && RO[i] < a + len) rows.push(i);
      if (CO[i] >= a && CO[i] < a + len) cols.push(i);
    }
    regions.push(rows, cols);
  }
  for (let b = 0; b < 9; b++) regions.push(UNITS[b * 3 + 2]);
  for (const reg of regions) {
    const inR = new Uint8Array(81);
    for (const i of reg) inR[i] = 1;
    const total = 45 * reg.length / 9;
    let inside = 0, partial = 0;
    const innies: number[] = [], outies: number[] = [];
    for (const cg of cages) {
      let cnt = 0;
      for (const i of cg.cells) if (inR[i]) cnt++;
      if (!cnt) continue;
      if (cnt === cg.cells.length) inside += cg.sum;
      else { partial += cg.sum; for (const i of cg.cells) (inR[i] ? innies : outies).push(i); }
    }
    if (innies.length && innies.length <= 8) add(innies, total - inside, false);
    if (outies.length && outies.length <= 8) add(outies, partial - (total - inside), false);
  }
  return cons;
}

export function solve(cages: Cage[], givens: number[], limit: number, nodeLimit: number): SolveResult {
  const cons = buildConstraints(cages), nK = cons.length;
  const kCells = cons.map(c => c.cells), kDist = cons.map(c => c.distinct);
  const kSum = new Int16Array(nK), kCnt = new Int8Array(nK), kUsed = new Uint16Array(nK);
  const cellK: number[][] = Array.from({ length: 81 }, () => []);
  cons.forEach((c, k) => { kSum[k] = c.sum; kCnt[k] = c.cells.length; for (const i of c.cells) cellK[i].push(k); });
  const g = new Uint8Array(81);
  const set = (i: number, d: number) => {
    const bit = 1 << (d - 1), ks = cellK[i];
    g[i] = d;
    for (let t = 0; t < ks.length; t++) { const k = ks[t]; kSum[k] -= d; kCnt[k]--; if (kDist[k]) kUsed[k] |= bit; }
  };
  const unset = (i: number, d: number) => {
    const bit = 1 << (d - 1), ks = cellK[i];
    g[i] = 0;
    for (let t = 0; t < ks.length; t++) { const k = ks[t]; kSum[k] += d; kCnt[k]++; if (kDist[k]) kUsed[k] ^= bit; }
  };
  for (let i = 0; i < 81; i++) if (givens[i]) {
    const bit = 1 << (givens[i] - 1);
    for (const k of cellK[i]) if (kDist[k] && (kUsed[k] & bit)) return { count: 0, sols: [], aborted: false, nodes: 0 };
    set(i, givens[i]);
  }
  const cand = new Uint16Array(82 * 81);
  const sols: number[][] = [];
  let nodes = 0, aborted = false;
  const lowD = (m: number) => 32 - Math.clz32(m & -m), highD = (m: number) => 32 - Math.clz32(m);

  function rec(depth: number): void {
    if (++nodes > nodeLimit) { aborted = true; return; }
    const cb = depth * 81;
    let empty = 0;
    for (let i = 0; i < 81; i++) {
      if (g[i]) { cand[cb + i] = 0; continue; }
      let u = 0;
      const ks = cellK[i];
      for (let t = 0; t < ks.length; t++) { const k = ks[t]; if (kDist[k]) u |= kUsed[k]; }
      const m = 511 & ~u;
      if (!m) return;
      cand[cb + i] = m; empty++;
    }
    if (!empty) { sols.push(Array.from(g)); return; }

    // propagation jusqu'à stabilité
    for (let pass = 0; pass < 10; pass++) {
      let changed = false;
      for (let k = 0; k < nK; k++) {
        const n = kCnt[k], s = kSum[k];
        if (!n) { if (s !== 0) return; continue; }
        if (s < n || s > 9 * n) return;
        const cells = kCells[k];
        if (kDist[k]) {
          if (s > 45) return;
          let uni = 0;
          for (let t = 0; t < cells.length; t++) { const i = cells[t]; if (!g[i]) uni |= cand[cb + i]; }
          const list = COMBOS[n][s], used = kUsed[k];
          let a = 0, req = 511;
          for (let t = 0; t < list.length; t++) { const m = list[t]; if ((m & used) || (m & ~uni)) continue; a |= m; req &= m; }
          if (!a) return;
          for (let t = 0; t < cells.length; t++) {
            const i = cells[t]; if (g[i]) continue;
            const o = cand[cb + i], nc = o & a;
            if (!nc) return;
            if (nc !== o) { cand[cb + i] = nc; changed = true; }
          }
          // chiffre obligatoire n'ayant qu'une place possible
          let r = req;
          while (r) {
            const bit = r & -r; r ^= bit;
            let cnt = 0, at = -1;
            for (let t = 0; t < cells.length; t++) { const i = cells[t]; if (!g[i] && (cand[cb + i] & bit)) { cnt++; at = i; if (cnt > 1) break; } }
            if (!cnt) return;
            if (cnt === 1 && cand[cb + at] !== bit) { cand[cb + at] = bit; changed = true; }
          }
        } else {
          // contrainte de somme seule : bornes min / max
          let mn = 0, mx = 0;
          for (let t = 0; t < cells.length; t++) { const i = cells[t]; if (!g[i]) { const m = cand[cb + i]; mn += lowD(m); mx += highD(m); } }
          if (s < mn || s > mx) return;
          for (let t = 0; t < cells.length; t++) {
            const i = cells[t]; if (g[i]) continue;
            const m = cand[cb + i];
            const lo = Math.max(1, s - (mx - highD(m))), hi = Math.min(9, s - (mn - lowD(m)));
            if (lo > hi) return;
            const nc = m & ((1 << hi) - 1) & ~((1 << (lo - 1)) - 1);
            if (!nc) return;
            if (nc !== m) { cand[cb + i] = nc; changed = true; }
          }
        }
      }
      // singletons nus : retirer le chiffre des cases liées
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const m = cand[cb + i];
        if (m & (m - 1)) continue;
        const ks = cellK[i];
        for (let t = 0; t < ks.length; t++) {
          const k = ks[t]; if (!kDist[k]) continue;
          const cells = kCells[k];
          for (let q = 0; q < cells.length; q++) {
            const j = cells[q];
            if (j === i || g[j] || !(cand[cb + j] & m)) continue;
            const nc = cand[cb + j] & ~m;
            if (!nc) return;
            cand[cb + j] = nc; changed = true;
          }
        }
      }
      if (!changed) break;
    }

    let best = -1, bc = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const p = POP[cand[cb + i]];
      if (p < bc) { bc = p; best = i; if (p === 1) break; }
    }
    let m = cand[cb + best];
    while (m) {
      const bit = m & -m; m ^= bit;
      const d = 32 - Math.clz32(bit);
      let ok = true;
      for (const k of cellK[best]) if (kDist[k] && (kUsed[k] & bit)) { ok = false; break; }
      if (!ok) continue;
      set(best, d);
      rec(depth + 1);
      unset(best, d);
      if (sols.length >= limit || aborted) return;
    }
  }
  rec(0);
  return { count: sols.length, sols, aborted, nodes };
}
