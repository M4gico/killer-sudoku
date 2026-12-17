// Générateur de killer sudoku.
// Porté sans changement d'algorithme depuis l'ancien index.html (GEN). L'ordre des appels à rand() doit
// rester EXACTEMENT le même : la grille du jour est tirée d'une graine donnée par le serveur et doit être
// identique pour tous les joueurs, quel que soit l'appareil (tests : generator.test.ts).
import { NB, RO, CO, BO } from '../sudoku/grid';
import { solve } from './solver';
import type { Cage, KillerPuzzle, Level } from './types';

/** mulberry32 : générateur pseudo-aléatoire reproductible à partir d'un entier 32 bits. */
export function mulberry32(seed: number) {
  let st = seed >>> 0;
  return () => {
    st = (st + 0x6D2B79F5) | 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CFG: Record<Level, { sizes: number[]; givens: number }> = {
  easy:   { sizes: [2, 2, 2, 3, 3, 3],          givens: 30 },
  medium: { sizes: [2, 2, 3, 3, 3, 4, 4],       givens: 16 },
  hard:   { sizes: [2, 3, 3, 4, 4, 4, 5],       givens: 12 },  // 12 (et non 6) : marche intermédiaire entre Medium et Expert
  expert: { sizes: [2, 3, 3, 4, 4, 5, 5, 6],    givens: 0 }
};

const SEEDED_ATTEMPTS = 40;

/**
 * seed (entier 32 bits) : grilles reproductibles, identiques pour tous (grille du jour). Sinon Math.random.
 * Un même générateur avec graine donne une suite de grilles : en créer un nouveau pour chaque grille du jour.
 */
export function createGenerator(seed?: number | null) {
  const seeded = seed != null;
  const rand = seeded ? mulberry32(seed) : Math.random;
  const rnd = (n: number) => (rand() * n) | 0;
  const shuffle = <T>(a: T[]): T[] => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /* ----- grille complète aléatoire ----- */
  function fillSolution(): number[] {
    const g: number[] = new Array(81).fill(0), rm = new Uint16Array(9), cm = new Uint16Array(9), bm = new Uint16Array(9);
    (function rec(i: number): boolean {
      if (i === 81) return true;
      const r = RO[i], c = CO[i], b = BO[i];
      for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        const bit = 1 << (d - 1);
        if ((rm[r] | cm[c] | bm[b]) & bit) continue;
        g[i] = d; rm[r] |= bit; cm[c] |= bit; bm[b] |= bit;
        if (rec(i + 1)) return true;
        g[i] = 0; rm[r] ^= bit; cm[c] ^= bit; bm[b] ^= bit;
      }
      return false;
    })(0);
    return g;
  }

  const cageObj = (cells: number[], sol: number[]): Cage => ({ cells: cells.slice().sort((a, b) => a - b), sum: cells.reduce((s, i) => s + sol[i], 0) });

  /* ----- découpage en cages (connexes, sans chiffre répété) ----- */
  function makeCages(sol: number[], sizes: number[]): Cage[] {
    const cageOf = new Int16Array(81).fill(-1);
    const cages: number[][] = [];
    let remaining = 81;
    const freeN = (i: number) => { let n = 0; for (const j of NB[i]) if (cageOf[j] < 0) n++; return n; };
    while (remaining > 0) {
      let best: number[] = [], bm = 9;
      for (let i = 0; i < 81; i++) if (cageOf[i] < 0) {
        const f = freeN(i);
        if (f < bm) { bm = f; best = [i]; } else if (f === bm) best.push(i);
      }
      const start = best[rnd(best.length)];
      const target = sizes[rnd(sizes.length)];
      const id = cages.length, cells = [start];
      let mask = 1 << (sol[start] - 1);
      cageOf[start] = id; remaining--;
      while (cells.length < target) {
        const fr: number[] = [];
        for (const x of cells) for (const j of NB[x])
          if (cageOf[j] < 0 && !(mask & (1 << (sol[j] - 1))) && fr.indexOf(j) < 0) fr.push(j);
        if (!fr.length) break;
        let mn = 9; for (const j of fr) mn = Math.min(mn, freeN(j));
        const cand = fr.filter(j => freeN(j) <= mn + 1);
        const j = cand[rnd(cand.length)];
        cells.push(j); cageOf[j] = id; mask |= 1 << (sol[j] - 1); remaining--;
      }
      cages.push(cells);
    }
    // fusion des cages d'une seule case avec une voisine
    const maxS = Math.max(...sizes) + 1;
    for (let id = 0; id < cages.length; id++) {
      if (cages[id].length !== 1) continue;
      const x = cages[id][0];
      let bestId = -1, bestLen = 99;
      for (const j of NB[x]) {
        const o = cageOf[j];
        if (o === id) continue;
        const oc = cages[o];
        if (oc.length >= maxS || oc.some(y => sol[y] === sol[x])) continue;
        if (oc.length < bestLen) { bestLen = oc.length; bestId = o; }
      }
      if (bestId >= 0) { cages[bestId].push(x); cageOf[x] = bestId; cages[id] = []; }
    }
    return cages.filter(c => c.length).map(c => cageObj(c, sol));
  }

  /* ----- découpe d'une cage en morceaux connexes ----- */
  function splitCage(cages: Cage[], idx: number, start: number, sol: number[]): Cage[] {
    const cells = cages[idx].cells, n = cells.length, inC = new Set(cells);
    const h = n >> 1;
    const part = new Set([start]);
    while (part.size < h) {
      const fr: number[] = [];
      for (const x of part) for (const j of NB[x]) if (inC.has(j) && !part.has(j) && fr.indexOf(j) < 0) fr.push(j);
      if (!fr.length) break;
      part.add(fr[rnd(fr.length)]);
    }
    const rest = cells.filter(x => !part.has(x)), restSet = new Set(rest), seen = new Set<number>();
    const groups = [Array.from(part)];
    for (const x of rest) {
      if (seen.has(x)) continue;
      const grp = [x]; seen.add(x);
      for (let q = 0; q < grp.length; q++) for (const j of NB[grp[q]]) if (restSet.has(j) && !seen.has(j)) { seen.add(j); grp.push(j); }
      groups.push(grp);
    }
    const out = cages.slice();
    out.splice(idx, 1, ...groups.map(gp => cageObj(gp, sol)));
    return out;
  }

  /* ----- déplace une case vers une cage voisine (garde des cages >= 2) ----- */
  function moveCell(cages: Cage[], cell: number, sol: number[]): Cage[] | null {
    const from = cages.findIndex(cg => cg.cells.indexOf(cell) >= 0);
    const src = cages[from].cells;
    if (src.length < 3) return null;
    const rest = src.filter(x => x !== cell);
    // la cage d'origine doit rester connexe
    const rs = new Set(rest), seen = new Set([rest[0]]), q = [rest[0]];
    while (q.length) { const x = q.pop()!; for (const j of NB[x]) if (rs.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } }
    if (seen.size !== rest.length) return null;
    const targets: number[] = [];
    for (const j of NB[cell]) {
      const t = cages.findIndex(cg => cg.cells.indexOf(j) >= 0);
      if (t === from || targets.indexOf(t) >= 0) continue;
      if (cages[t].cells.length >= 6 || cages[t].cells.some(y => sol[y] === sol[cell])) continue;
      targets.push(t);
    }
    if (!targets.length) return null;
    const t = targets[rnd(targets.length)];
    const out = cages.slice();
    out[from] = cageObj(rest, sol);
    out[t] = cageObj(cages[t].cells.concat([cell]), sol);
    return out;
  }

  function generate(level: Level): KillerPuzzle {
    const cfg = CFG[level] || CFG.easy;
    const t0 = Date.now(), deadline = t0 + 7000;
    let fallback: { puzzle: KillerPuzzle; singles: number } | null = null;
    for (let attempt = 0; ; attempt++) {
      const sol = fillSolution();
      let cages = makeCages(sol, cfg.sizes);
      const givens: number[] = new Array(81).fill(0);
      let cnt = 0;
      for (const i of shuffle(Array.from({ length: 41 }, (_, k) => k))) {
        if (cnt >= cfg.givens) break;
        givens[i] = sol[i]; givens[80 - i] = sol[80 - i]; cnt += i === 40 ? 1 : 2;
      }
      let ok = false;
      for (let it = 0; it < 120; it++) {
        const res = solve(cages, givens, 2, 40000);
        if (res.aborted) break;
        if (res.count === 1) { ok = true; break; }
        const other = res.sols.find(s => s.some((v, i) => v !== sol[i]))!;
        const diff: number[] = [];
        for (let i = 0; i < 81; i++) if (other[i] !== sol[i]) diff.push(i);
        if (cfg.givens > 0) {
          const i = diff[rnd(diff.length)];
          givens[i] = sol[i];
        } else {
          // Expert : aucun chiffre donné -> on remodèle les cages
          shuffle(diff);
          let next: Cage[] | null = null;
          for (const i of diff) { next = moveCell(cages, i, sol); if (next) break; }
          if (!next) {
            let bestIdx = -1, bestLen = 1, at = -1;
            for (const i of diff) {
              const idx = cages.findIndex(cg => cg.cells.indexOf(i) >= 0);
              if (cages[idx].cells.length > bestLen) { bestLen = cages[idx].cells.length; bestIdx = idx; at = i; }
            }
            if (bestIdx < 0) break;
            next = splitCage(cages, bestIdx, at, sol);
          }
          cages = next;
        }
      }
      if (ok) {
        const singles = cages.filter(c => c.cells.length === 1).length;
        const puzzle: KillerPuzzle = { level, solution: sol, cages, givens, ms: Date.now() - t0, attempts: attempt + 1 };
        if (singles === 0 || cfg.givens > 0) return puzzle;
        if (!fallback || singles < fallback.singles) fallback = { puzzle, singles };
      }
      // Avec une graine, on compte les essais au lieu du temps : le résultat ne dépend pas de la vitesse de l'appareil.
      if (fallback && (seeded ? attempt >= SEEDED_ATTEMPTS : Date.now() > deadline)) return fallback.puzzle;
    }
  }

  return { generate };
}

/** Une grille : aléatoire, ou reproductible si seed est fourni (grille du jour). */
export function generatePuzzle(level: Level, seed?: number | null): KillerPuzzle {
  return createGenerator(seed).generate(level);
}
