// Moteur d'indices : trouve la prochaine déduction logique et l'explique
// (ne remplit jamais de case à la place du joueur).
// Porté sans changement de logique ni de textes depuis l'ancien index.html.
import { boxOf, colOf, COMBOS, digitsOf, PEERS, rowOf, UNITS } from '../sudoku/grid';
import type { Cage } from './types';

/** Une étape d'indice : cases surlignées (cells), cases en surbrillance foncée (focus), textes niveau 1 et 2. */
export interface HintStep { title: string; cells: number[]; focus: number[]; l1: string; l2: string; cell?: number; digit?: number }

export interface HintInput { cages: Cage[]; values: number[]; solution: number[] }

type Kind = 'in' | 'out';
interface Region { name: string; single: boolean; total: number; inside: number; partial: number; innies: number[]; outies: number[]; inSum: number; outSum: number }
interface SetInfo { P: number; placedSum: number; empty: number[]; combos: number[]; allowed: number; req: number; cellAllow: number[] }
type CageInfoT = SetInfo & { cg: Cage; k: number };
interface Analysis { infos: CageInfoT[]; e: number[] }
interface St { vals: number[]; cand: number[]; _an: Analysis | null }
type Step =
  | { t: 'cagePoint'; k: number; d: number }
  | { t: 'point' | 'unitCage'; u: number; d: number }
  | { t: 'r45'; ri: number; kind: Kind }
  | { t: 'pair' | 'hpair' | 'triple'; u: number }
  | { t: 'pairCage'; k: number };

const bitD = (d: number) => 1 << (d - 1);
const pc = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const lowD = (m: number) => 32 - Math.clz32(m & -m), highD = (m: number) => 32 - Math.clz32(m);
const BOX_NAMES = ['en haut à gauche', 'en haut au centre', 'en haut à droite', 'du milieu à gauche', 'central',
  'du milieu à droite', 'en bas à gauche', 'en bas au centre', 'en bas à droite'];
export const unitName = (u: number) => { const n = (u / 3) | 0, t = u % 3; return t === 0 ? `la ligne ${n + 1}` : t === 1 ? `la colonne ${n + 1}` : `le bloc ${BOX_NAMES[n]}`; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const listD = (m: number) => { const a = digitsOf(m); return a.length < 2 ? String(a[0] || '') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]; };
const combosTxt = (list: number[]) => list.slice(0, 6).map(m => digitsOf(m).join('+')).join(' ou ') + (list.length > 6 ? '…' : '');
const unitsOf = (i: number) => [rowOf(i) * 3, colOf(i) * 3 + 1, boxOf(i) * 3 + 2];
const commonUnits = (cells: number[]) => unitsOf(cells[0]).filter(u => cells.every(i => UNITS[u].indexOf(i) >= 0));

/** Indice pour l'état de grille donné : une ou plusieurs étapes à montrer dans l'ordre. */
export function buildHint(input: HintInput): HintStep[] {
  const { cages, values, solution } = input;
  const cageOf = new Int16Array(81);
  cages.forEach((cg, k) => cg.cells.forEach(i => (cageOf[i] = k)));

  // Régions pour la règle des 45 : lignes, colonnes, blocs, puis bandes de 2-3 lignes/colonnes
  function buildRegions(): Region[] {
    const regs: Region[] = [];
    const mk = (cells: number[], name: string, k: number, single: boolean) => {
      const inR = new Uint8Array(81);
      cells.forEach(i => (inR[i] = 1));
      let inside = 0, partial = 0;
      const innies: number[] = [], outies: number[] = [];
      cages.forEach(cg => {
        let c = 0;
        for (const i of cg.cells) if (inR[i]) c++;
        if (!c) return;
        if (c === cg.cells.length) inside += cg.sum;
        else { partial += cg.sum; cg.cells.forEach(i => (inR[i] ? innies : outies).push(i)); }
      });
      const total = 45 * k;
      regs.push({ name, single, total, inside, partial, innies, outies, inSum: total - inside, outSum: partial - (total - inside) });
    };
    for (let u = 0; u < 27; u++) mk(UNITS[u], unitName(u), 1, true);
    for (let len = 2; len <= 3; len++) for (let a = 0; a + len <= 9; a++) {
      const rows: number[] = [], cols: number[] = [];
      for (let i = 0; i < 81; i++) {
        if (rowOf(i) >= a && rowOf(i) < a + len) rows.push(i);
        if (colOf(i) >= a && colOf(i) < a + len) cols.push(i);
      }
      const nm = (w: string) => len === 2 ? `les ${w}s ${a + 1} et ${a + 2}` : `les ${w}s ${a + 1} à ${a + 3}`;
      mk(rows, nm('ligne'), len, false);
      mk(cols, nm('colonne'), len, false);
    }
    return regs;
  }

  function explain45(reg: Region, kind: Kind, S: number, placed: number) {
    const p = placed ? ` Les chiffres déjà placés parmi elles font ${placed}.` : '';
    if (kind === 'in')
      return `${cap(reg.name)} totalise ${reg.total}. Les cages entièrement à l'intérieur font ${reg.inside} : les autres cases (surlignées) font donc ${reg.total} − ${reg.inside} = ${S}.${p}`;
    return `Les cages qui touchent ${reg.name} totalisent ${reg.partial}. Comme ${reg.name} fait ${reg.total} et que les parties à l'intérieur font ${reg.total - reg.inside}, les cases qui dépassent (surlignées) font ${reg.partial} − ${reg.total - reg.inside} = ${S}.${p}`;
  }

  function hintBase(): St {
    const vals = values.slice(), cand: number[] = new Array(81).fill(0);
    for (let i = 0; i < 81; i++) if (!vals[i]) {
      let used = 0;
      for (const j of PEERS[i]) if (vals[j]) used |= bitD(vals[j]);
      for (const j of cages[cageOf[i]].cells) if (vals[j]) used |= bitD(vals[j]);
      cand[i] = 511 & ~used;
    }
    return { vals, cand, _an: null };
  }
  const cloneSt = (s: St): St => ({ vals: s.vals, cand: s.cand.slice(), _an: s._an }); // le cache reste valide tant que rien n'est éliminé

  function cageInfo(st: St, k: number) {
    const cg = cages[k];
    return Object.assign(setInfo(cg.cells, cg.sum, st.vals, st.cand), { cg, k });
  }
  // Analyse d'un groupe de cases distinctes de somme connue : combinaisons et chiffres possibles par case
  function setInfo(cells: number[], sum: number, vals: number[], cand: number[]) {
    let P = 0, placedSum = 0, uni = 0;
    const empty: number[] = [];
    for (const i of cells) {
      if (vals[i]) { P |= bitD(vals[i]); placedSum += vals[i]; }
      else { empty.push(i); uni |= cand[i]; }
    }
    const combos: number[] = [], n = empty.length, cellAllow: number[] = new Array(n).fill(0), path: number[] = new Array(n);
    let allowed = 0, req = 511;
    for (const m of (sum >= 0 && sum <= 45 && COMBOS[cells.length][sum]) || []) {
      if ((m & P) !== P) continue;
      const rest = m & ~P;
      if (rest & ~uni) continue;
      // la combinaison doit pouvoir se répartir dans les cases vides (un chiffre par case)
      const ok: number[] = new Array(n).fill(0);
      let any = false;
      (function rec(t: number, avail: number) {
        if (t === n) { any = true; for (let q = 0; q < n; q++) ok[q] |= path[q]; return; }
        let mm = cand[empty[t]] & avail;
        while (mm) { const b = mm & -mm; mm ^= b; path[t] = b; rec(t + 1, avail ^ b); }
      })(0, rest);
      if (!any) continue;
      combos.push(m); allowed |= rest; req &= rest;
      for (let q = 0; q < n; q++) cellAllow[q] |= ok[q];
    }
    if (!combos.length) req = 0;
    return { P, placedSum, empty, combos, allowed, req, cellAllow };
  }
  // candidats « effectifs » = candidats compatibles avec les combinaisons de leur cage (mis en cache)
  function analyse(st: St): Analysis {
    if (st._an) return st._an;
    const infos = cages.map((_, k) => cageInfo(st, k));
    const e: number[] = new Array(81).fill(0);
    infos.forEach(inf => inf.empty.forEach((i, q) => (e[i] = st.cand[i] & inf.cellAllow[q])));
    return (st._an = { infos, e });
  }

  function findPlacement(st: St, base: St, regs: Region[]): HintStep | null {
    const { infos, e } = analyse(st);
    // 1. cage avec une seule case vide
    for (const inf of infos) if (inf.empty.length === 1) {
      const i = inf.empty[0], d = inf.cg.sum - inf.placedSum;
      if (d >= 1 && d <= 9 && (st.cand[i] & bitD(d)))
        return { cell: i, digit: d, title: 'Cage presque complète', cells: inf.cg.cells, focus: [i],
          l1: `La cage de ${inf.cg.sum} surlignée n'a plus qu'une case vide.`,
          l2: `Les chiffres déjà placés dans cette cage font ${inf.placedSum}. Combien manque-t-il pour atteindre ${inf.cg.sum} ?` };
    }
    // 2. règle des 45 laissant une seule case inconnue
    const r45 = (single: boolean): HintStep | null => {
      for (const reg of regs) {
        if (reg.single !== single) continue;
        for (const [set, S, kind] of [[reg.innies, reg.inSum, 'in'], [reg.outies, reg.outSum, 'out']] as [number[], number, Kind][]) {
          if (!set.length) continue;
          const empty = set.filter(i => !st.vals[i]);
          if (empty.length !== 1) continue;
          const placed = set.reduce((a, i) => a + (st.vals[i] || 0), 0), d = S - placed, i = empty[0];
          if (d < 1 || d > 9 || !(st.cand[i] & bitD(d))) continue;
          const l2 = set.length > 1
            ? explain45(reg, kind, S, placed) + ` Il ne reste qu'une case vide parmi elles : calcule sa valeur.`
            : kind === 'in'
              ? `${cap(reg.name)} totalise ${reg.total}. Les cages entièrement à l'intérieur font ${reg.inside} ; une seule case n'appartient à aucune d'elles (en surbrillance foncée). Que vaut-elle ?`
              : `Les cages qui touchent ${reg.name} totalisent ${reg.partial}, alors que ${reg.name} fait ${reg.total} et que ses cages intérieures font ${reg.inside}. Une seule case dépasse (en surbrillance foncée) : que vaut-elle ?`;
          return { cell: i, digit: d, title: 'Règle des 45', cells: set.length > 1 ? set : reg.single ? UNITS[regs.indexOf(reg)] : set, focus: [i],
            l1: `Applique la règle des 45 sur ${reg.name} : une seule case y reste inconnue.`, l2 };
        }
      }
      return null;
    };
    let r = r45(true);
    if (r) return r;
    // 3. singleton caché dans une ligne / colonne / bloc
    for (let u = 0; u < 27; u++) {
      let placed = 0;
      for (const i of UNITS[u]) if (st.vals[i]) placed |= bitD(st.vals[i]);
      for (let d = 1; d <= 9; d++) {
        if (placed & bitD(d)) continue;
        const spots = UNITS[u].filter(i => !st.vals[i] && (e[i] & bitD(d)));
        if (spots.length === 1)
          return { cell: spots[0], digit: d, title: 'Une seule place possible', cells: UNITS[u], focus: [],
            l1: `Dans ${unitName(u)}, un chiffre n'a plus qu'une seule place possible.`,
            l2: `Cherche où peut aller le ${d} dans ${unitName(u)} : toutes les autres cases vides l'excluent (par leur ligne, leur colonne, leur bloc ou les combinaisons de leur cage).` };
      }
    }
    // 4. chiffre obligatoire d'une cage avec une seule place
    for (const inf of infos) {
      let rq = inf.req;
      while (rq) {
        const b = rq & -rq; rq ^= b;
        const spots = inf.empty.filter(i => e[i] & b);
        if (spots.length === 1)
          return { cell: spots[0], digit: lowD(b), title: 'Chiffre obligatoire dans une cage', cells: inf.cg.cells, focus: [],
            l1: `La cage de ${inf.cg.sum} surlignée contient un chiffre obligatoire qui n'a qu'une place possible.`,
            l2: `Toutes les combinaisons possibles de cette cage (${combosTxt(inf.combos)}) contiennent le ${lowD(b)}, et une seule de ses cases peut l'accueillir.` };
      }
    }
    // 5. singleton nu
    for (let i = 0; i < 81; i++) {
      if (st.vals[i]) continue;
      const m = e[i];
      if (!m || (m & (m - 1))) continue;
      const inf = infos[cageOf[i]];
      const mask = (cells: number[]) => cells.reduce((a, j) => a | (st.vals[j] ? bitD(st.vals[j]) : 0), 0);
      const parts = [
        `ligne : ${listD(mask(UNITS[rowOf(i) * 3])) || 'aucun'}`,
        `colonne : ${listD(mask(UNITS[colOf(i) * 3 + 1])) || 'aucun'}`,
        `bloc : ${listD(mask(UNITS[boxOf(i) * 3 + 2])) || 'aucun'}`
      ];
      if (inf.P) parts.push(`cage : ${listD(inf.P)}`);
      const comboEx = st.cand[i] & ~m, stepEx = base.cand[i] & ~st.cand[i];
      let l2 = `Déjà présents — ${parts.join(' · ')}.`;
      if (comboEx) l2 += ` Les combinaisons de la cage de ${inf.cg.sum} (${combosTxt(inf.combos)}) excluent ${listD(comboEx)}.`;
      if (stepEx) l2 += ` Les étapes précédentes ont éliminé ${listD(stepEx)}.`;
      return { cell: i, digit: lowD(m), title: 'Un seul chiffre possible', cells: [i], focus: [i],
        l1: `La case surlignée n'a plus qu'un seul chiffre possible.`, l2: l2 + ' Quel chiffre reste-t-il ?' };
    }
    // 6. règle des 45 sur plusieurs lignes / colonnes
    return r45(false);
  }

  // Étapes d'élimination (re-vérifiées à chaque application)
  function listSteps(regs: Region[]): Step[] {
    const steps: Step[] = [];
    cages.forEach((_, k) => { for (let d = 1; d <= 9; d++) steps.push({ t: 'cagePoint', k, d }); });
    for (let u = 0; u < 27; u++) for (let d = 1; d <= 9; d++) steps.push({ t: 'point', u, d });
    for (let u = 0; u < 27; u++) for (let d = 1; d <= 9; d++) steps.push({ t: 'unitCage', u, d });
    regs.forEach((_, ri) => steps.push({ t: 'r45', ri, kind: 'in' }, { t: 'r45', ri, kind: 'out' }));
    for (let u = 0; u < 27; u++) steps.push({ t: 'pair', u });
    for (let u = 0; u < 27; u++) steps.push({ t: 'hpair', u });
    for (let u = 0; u < 27; u++) steps.push({ t: 'triple', u });
    cages.forEach((_, k) => steps.push({ t: 'pairCage', k }));
    return steps;
  }

  function applyStep(st: St, s: Step, regs: Region[]): HintStep | null {
    const r = applyStepRaw(st, s, regs);
    if (r) st._an = null; // les candidats ont changé
    return r;
  }

  function applyStepRaw(st: St, s: Step, regs: Region[]): HintStep | null {
    const { infos, e } = analyse(st);
    if (s.t === 'cagePoint') {
      const inf = infos[s.k], b = bitD(s.d);
      if (!(inf.req & b)) return null;
      const spots = inf.empty.filter(i => e[i] & b);
      if (spots.length < 2) return null;
      for (const u of commonUnits(spots)) {
        const targets = UNITS[u].filter(j => !st.vals[j] && cageOf[j] !== s.k && (e[j] & b));
        if (!targets.length) continue;
        targets.forEach(j => (st.cand[j] &= ~b));
        return { title: 'Chiffre imposé par une cage', cells: inf.cg.cells, focus: targets,
          l1: `La cage de ${inf.cg.sum} surlignée impose un chiffre qui bloque ${unitName(u)}.`,
          l2: `Toutes les combinaisons possibles de la cage de ${inf.cg.sum} (${combosTxt(inf.combos)}) contiennent le ${s.d}. Dans cette cage, il ne peut aller que dans ${unitName(u)} : élimine donc le ${s.d} des autres cases de ${unitName(u)} (en surbrillance foncée).` };
      }
      return null;
    }
    if (s.t === 'point' || s.t === 'unitCage') {
      const U = UNITS[s.u], b = bitD(s.d);
      if (U.some(i => st.vals[i] === s.d)) return null;
      const spots = U.filter(i => !st.vals[i] && (e[i] & b));
      if (spots.length < 2) return null;
      if (s.t === 'point') {
        for (const v of commonUnits(spots)) {
          if (v === s.u) continue;
          const targets = UNITS[v].filter(j => !st.vals[j] && U.indexOf(j) < 0 && (e[j] & b));
          if (!targets.length) continue;
          targets.forEach(j => (st.cand[j] &= ~b));
          return { title: 'Chiffre aligné', cells: spots, focus: targets,
            l1: `Dans ${unitName(s.u)}, un chiffre est forcément placé dans ${unitName(v)}.`,
            l2: `Dans ${unitName(s.u)}, le ${s.d} ne peut aller que dans les cases surlignées, toutes situées dans ${unitName(v)}. Le ${s.d} de ${unitName(v)} est donc là : élimine-le des autres cases de ${unitName(v)} (en surbrillance foncée).` };
        }
        return null;
      }
      const k = cageOf[spots[0]];
      if (!spots.every(i => cageOf[i] === k)) return null;
      const cg = cages[k];
      const targets = cg.cells.filter(j => !st.vals[j] && spots.indexOf(j) < 0 && (e[j] & b));
      if (!targets.length) return null;
      targets.forEach(j => (st.cand[j] &= ~b));
      return { title: 'Chiffre forcé dans une cage', cells: spots, focus: targets,
        l1: `Dans ${unitName(s.u)}, un chiffre ne peut aller que dans la cage de ${cg.sum}.`,
        l2: `Dans ${unitName(s.u)}, le ${s.d} ne peut aller que dans les cases surlignées, qui font toutes partie de la cage de ${cg.sum}. Comme un chiffre ne se répète pas dans une cage, élimine le ${s.d} des autres cases de cette cage (en surbrillance foncée).` };
    }
    if (s.t === 'r45') {
      const reg = regs[s.ri], set = s.kind === 'in' ? reg.innies : reg.outies, S0 = s.kind === 'in' ? reg.inSum : reg.outSum;
      if (!set.length) return null;
      const empty = set.filter(i => !st.vals[i]);
      if (empty.length < 2 || empty.length > 6) return null;
      const placed = set.reduce((a, i) => a + (st.vals[i] || 0), 0), S = S0 - placed;
      if (S < empty.length || S > 9 * empty.length) return null;
      const distinct = commonUnits(empty).length > 0 || empty.every(i => cageOf[i] === cageOf[empty[0]]);
      const rem = new Map<number, number>();
      let combos: number[] = [];
      if (distinct) {
        const inf = setInfo(empty, S, st.vals, e);
        combos = inf.combos;
        inf.empty.forEach((i, q) => { const r = e[i] & ~inf.cellAllow[q]; if (r) rem.set(i, r); });
      } else {
        let mn = 0, mx = 0;
        empty.forEach(i => { mn += lowD(e[i]); mx += highD(e[i]); });
        empty.forEach(i => {
          const lo = Math.max(1, S - (mx - highD(e[i]))), hi = Math.min(9, S - (mn - lowD(e[i])));
          const range = lo > hi ? 0 : ((1 << hi) - 1) & ~((1 << (lo - 1)) - 1);
          const r = e[i] & ~range;
          if (r) rem.set(i, r);
        });
      }
      if (!rem.size) return null;
      rem.forEach((r, i) => (st.cand[i] &= ~r));
      const detail = distinct
        ? ` Ces chiffres ne peuvent pas se répéter : combinaisons possibles ${combosTxt(combos)}.`
        : ` Compare cette somme aux valeurs possibles de chaque case.`;
      return { title: 'Règle des 45', cells: set, focus: [...rem.keys()],
        l1: `Applique la règle des 45 sur ${reg.name} : les cases surlignées ont une somme connue.`,
        l2: explain45(reg, s.kind, S0, placed) + detail + ` Cela élimine des possibilités dans les cases en surbrillance foncée.` };
    }
    if (s.t === 'pair' || s.t === 'pairCage') {
      const cells = s.t === 'pair' ? UNITS[s.u] : cages[(s as { k: number }).k].cells;
      const where = s.t === 'pair' ? unitName(s.u) : `la cage de ${cages[(s as { k: number }).k].sum}`;
      const empty = cells.filter(i => !st.vals[i]);
      for (let a = 0; a < empty.length; a++) {
        const m = e[empty[a]];
        if (pc(m) !== 2) continue;
        for (let c = a + 1; c < empty.length; c++) {
          if (e[empty[c]] !== m) continue;
          const targets = empty.filter(j => j !== empty[a] && j !== empty[c] && (e[j] & m));
          if (!targets.length) continue;
          targets.forEach(j => (st.cand[j] &= ~m));
          return { title: 'Paire de chiffres', cells: [empty[a], empty[c]], focus: targets,
            l1: `Dans ${where}, deux cases se partagent les deux mêmes chiffres possibles.`,
            l2: `Les deux cases surlignées ne peuvent contenir que ${listD(m)} : ces deux chiffres y sont forcément. Élimine-les des autres cases de ${where} (en surbrillance foncée).` };
        }
      }
      return null;
    }
    if (s.t === 'hpair') {
      // paire cachée : deux chiffres qui n'ont que les deux mêmes places dans une unité
      const U = UNITS[s.u], empty = U.filter(i => !st.vals[i]);
      let placed = 0;
      U.forEach(i => { if (st.vals[i]) placed |= bitD(st.vals[i]); });
      const spotsOf = (d: number) => empty.filter(i => e[i] & bitD(d));
      for (let d1 = 1; d1 <= 9; d1++) {
        if (placed & bitD(d1)) continue;
        const s1 = spotsOf(d1);
        if (s1.length !== 2) continue;
        for (let d2 = d1 + 1; d2 <= 9; d2++) {
          if (placed & bitD(d2)) continue;
          const s2 = spotsOf(d2);
          if (s2.length !== 2 || s2[0] !== s1[0] || s2[1] !== s1[1]) continue;
          const keep = bitD(d1) | bitD(d2);
          const targets = s1.filter(i => e[i] & ~keep);
          if (!targets.length) continue;
          targets.forEach(i => (st.cand[i] &= keep));
          return { title: 'Paire cachée', cells: U, focus: s1,
            l1: `Dans ${unitName(s.u)}, deux chiffres n'ont que deux places possibles, les mêmes.`,
            l2: `Dans ${unitName(s.u)}, le ${d1} et le ${d2} ne peuvent aller que dans les deux cases en surbrillance foncée. Ces deux cases contiennent donc ${d1} et ${d2} : élimine-y toutes les autres possibilités.` };
        }
      }
      return null;
    }
    if (s.t === 'triple') {
      const U = UNITS[s.u], empty = U.filter(i => !st.vals[i] && pc(e[i]) <= 3);
      const all = U.filter(i => !st.vals[i]);
      for (let a = 0; a < empty.length; a++) for (let b = a + 1; b < empty.length; b++) for (let c = b + 1; c < empty.length; c++) {
        const m = e[empty[a]] | e[empty[b]] | e[empty[c]];
        if (pc(m) !== 3) continue;
        const trio = [empty[a], empty[b], empty[c]];
        const targets = all.filter(j => trio.indexOf(j) < 0 && (e[j] & m));
        if (!targets.length) continue;
        targets.forEach(j => (st.cand[j] &= ~m));
        return { title: 'Triplet de chiffres', cells: trio, focus: targets,
          l1: `Dans ${unitName(s.u)}, trois cases se partagent trois chiffres.`,
          l2: `Les trois cases surlignées ne peuvent contenir que ${listD(m)} : ces trois chiffres y sont forcément. Élimine-les des autres cases de ${unitName(s.u)} (en surbrillance foncée).` };
      }
      return null;
    }
    return null;
  }

  // Conseil de départ quand aucune déduction simple n'aboutit : le meilleur groupe « règle des 45 »
  function startTip(regs: Region[], base: St): HintStep | null {
    const { e } = analyse(base);
    type Best = { score: number; reg: Region; set: number[]; S0: number; kind: Kind; placed: number; empty: number[]; S: number; distinct: boolean; combos: number };
    let best = null as Best | null;
    regs.forEach(reg => {
      for (const [set, S0, kind] of [[reg.innies, reg.inSum, 'in'], [reg.outies, reg.outSum, 'out']] as [number[], number, Kind][]) {
        const empty = set.filter(i => !base.vals[i]);
        if (empty.length < 2 || empty.length > 4) continue;
        const placed = set.reduce((a, i) => a + (base.vals[i] || 0), 0), S = S0 - placed;
        const distinct = commonUnits(empty).length > 0;
        const combos = distinct ? setInfo(empty, S, base.vals, e).combos.length : 99;
        const score = empty.length * 10 + combos + (reg.single ? 0 : 5);
        if (!best || score < best.score) best = { score, reg, set, S0, kind, placed, empty, S, distinct, combos };
      }
    });
    if (!best) return null;
    const b: Best = best, inf = b.distinct ? setInfo(b.empty, b.S, base.vals, e) : null;
    return { title: 'Point de départ : la règle des 45', cells: b.set, focus: [],
      l1: `Pas de déduction immédiate : commence par la règle des 45 sur ${b.reg.name}.`,
      l2: explain45(b.reg, b.kind, b.S0, b.placed) +
        (inf ? ` Ces cases sont dans une même unité : combinaisons possibles ${combosTxt(inf.combos)}.` : '') +
        ` Note ces possibilités, puis croise-les avec les cages voisines.` };
  }

  function buildHint(): HintStep[] {
    const wrong: number[] = [];
    for (let i = 0; i < 81; i++) if (values[i] && values[i] !== solution[i]) wrong.push(i);
    if (wrong.length) {
      const u = boxOf(wrong[0]) * 3 + 2;
      return [{ title: 'Erreur dans la grille', cells: UNITS[u], focus: [],
        l1: 'Au moins un chiffre placé est incorrect : le raisonnement ne peut pas aboutir tant qu\'il reste.',
        l2: `Regarde dans ${unitName(u)} : un des chiffres que tu as placés n'est pas le bon.` }];
    }
    const regs = buildRegions(), base = hintBase(), steps = listSteps(regs);
    let p = findPlacement(base, base, regs);
    if (p) return [p];
    // une étape d'élimination suffit-elle ?
    for (const s of steps) {
      const st = cloneSt(base), r = applyStep(st, s, regs);
      if (!r) continue;
      p = findPlacement(st, base, regs);
      if (p) return [r, p];
    }
    // sinon : enchaîne des éliminations, puis retire celles qui ne servent pas
    const st = cloneSt(base), applied: Step[] = [];
    for (let n = 0; n < 80 && !p; n++) {
      const s = steps.find(x => applyStep(st, x, regs));
      if (!s) break;
      applied.push(s);
      p = findPlacement(st, base, regs);
    }
    if (p) {
      const replay = (list: Step[]): HintStep[] | null => {
        const t = cloneSt(base), out: HintStep[] = [];
        for (const s of list) { const r = applyStep(t, s, regs); if (!r) return null; out.push(r); }
        const q = findPlacement(t, base, regs);
        return q ? out.concat([q]) : null;
      };
      let chain = applied.slice();
      for (let i = 0; i < chain.length;) {
        const trial = chain.filter((_, j) => j !== i);
        if (replay(trial)) chain = trial; else i++;
      }
      return replay(chain) || [];
    }
    const tip = startTip(regs, base);
    if (tip) return [tip];
    return [{ title: 'Pas de déduction simple', cells: [], focus: [],
      l1: 'Je ne trouve pas de déduction simple à partir des chiffres placés.',
      l2: 'Remplis les notes et cherche une cage dont les combinaisons recoupent une ligne ou un bloc. La règle des 45 appliquée à plusieurs lignes ou colonnes peut aussi débloquer la situation.' }];
  }

  return buildHint();
}
