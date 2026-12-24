// Tutoriel : démonstration animée sur un plateau 9×9 qui remplace le vrai plateau.
// La partie en cours n'est jamais touchée. TUTO = étapes ; chaque étape a des temps (beats) qu'on avance
// avec « Suivant ». Un beat décrit l'état final affiché (cam, frame, spot, cage, ask, cause, cross, strip) ;
// anim() joue la transition ; place = cases remplies à la fin du beat.
// Porté depuis l'ancien index.html : mêmes étapes, mêmes textes, mêmes durées.
import { Platform } from 'react-native';
import { create } from 'zustand';

import { UNITS } from '@/games/sudoku/grid';

const WEB = Platform.OS === 'web';

/* ---------- grille de démonstration ---------- */
// GEN(4).generate('easy'), avec 27 cases vides choisies pour les explications.
const TP = {
  sol: '413859267672134598589762134754621983291483675368597412825316749137945826946278351',
  cages: [[16, 64, 72, 73], [11, 54, 55, 63], [13, 7, 8], [12, 17, 26], [8, 74, 75], [21, 56, 65, 66], [7, 71, 80], [16, 4, 5, 6], [20, 60, 61, 62],
    [11, 36, 45, 46], [17, 15, 16, 25], [15, 0, 9, 18], [21, 27, 28, 37], [11, 34, 35], [3, 52, 53], [18, 42, 43, 44], [20, 49, 50, 51], [12, 23, 24, 33],
    [13, 13, 14, 22], [8, 57, 58, 67], [19, 59, 68, 69], [18, 76, 77, 78], [7, 70, 79], [17, 19, 20], [4, 32, 41], [16, 30, 31, 40], [16, 3, 12, 21],
    [13, 29, 38, 47], [9, 39, 48], [13, 1, 2, 10, 11]],
  empty: [20, 52, 54, 74, 13, 32, 41,   // cases expliquées
    1, 5, 8, 9, 15, 27, 29, 33, 36, 39, 44, 47, 49, 57, 60, 66, 68, 71, 76, 78]
};
export const TB = (() => {
  const sol = TP.sol.split('').map(Number);
  const cages = TP.cages.map(a => ({ sum: a[0], cells: a.slice(1) }));
  const cageOf = new Int16Array(81);
  cages.forEach((c, k) => c.cells.forEach(i => (cageOf[i] = k)));
  return { sol, cages, cageOf, start: sol.map((v, i) => (TP.empty.includes(i) ? 0 : v)) };
})();
const tR = (r: number) => UNITS[r * 3], tC = (c: number) => UNITS[c * 3 + 1], tB = (b: number) => UNITS[b * 3 + 2];
const tCage = (i: number) => TB.cages[TB.cageOf[i]].cells;
const tUnion = (...a: number[][]) => [...new Set(([] as number[]).concat(...a))];

/** Bandeau sous le plateau : texte (HTML simple) ou liste de contrôle 1-9. */
export type Strip = string | { check: number[]; live?: boolean } | undefined;
interface Beat {
  text: string;
  cam?: number[]; frame?: number[]; spot?: number[]; cage?: number[]; ask?: number[]; cause?: number[];
  cross?: Record<number, number>; strip?: Strip; place?: number[] | 'rest'; fast?: boolean;
  anim?: () => Promise<void>;
  playButton?: boolean;    // bouton « Lancer une partie Easy »
}
interface Step { title: string; beats: Beat[] }

export const TUTO: Step[] = [
  { title: 'Une nouvelle partie', beats: [
    { text: `<p>Voici une partie de <b>Killer Sudoku</b>, comme quand tu lances une nouvelle partie.</p>
        <p>Le but : remplir chaque case vide avec un chiffre de <b>1 à 9</b>. Les chiffres en gris sont donnés au départ.</p>`,
      anim: async () => { for (const i of TP.empty.slice().sort((a, b) => a - b)) { tPing(i); await tWait(30); } } },
    { text: `<p>Les traits épais découpent la grille en <b>9 lignes</b>, <b>9 colonnes</b> et <b>9 blocs</b> de 3×3 cases.</p>`,
      frame: tB(4), spot: tB(4),
      anim: async () => {
        for (const u of [tR(4), tC(4)]) { tShow({ text: '', frame: u, spot: u }); await tWait(1300); }
      } },
    { text: `<p>En plus, des <b>cages</b> en pointillés regroupent quelques cases. Le petit nombre dans leur coin est la <b>somme</b> de leurs chiffres.</p>
        <p>Zoom sur une cage : 8 + 1 + 7 = 16.</p>`,
      cam: tCage(3), spot: tCage(3), cage: tCage(3),
      strip: '<span class="eq">8 + 1 + 7 = <b>16</b> <span class="yes">✓</span></span>' }
  ] },
  { title: 'Règle 1 : les lignes', beats: [
    { text: `<p>Chaque <b>ligne</b> contient tous les chiffres de 1 à 9, <b>une seule fois</b> chacun.</p>
        <p>Dans la ligne encadrée, il ne reste qu'une case vide.</p>`,
      frame: tR(2), spot: tR(2), ask: [20] },
    { text: `<p>Passons la ligne en revue : 5, 8, 7, 6, 2, 1, 3, 4… Un seul chiffre manque : le <b>9</b>.</p>
        <p>Il ne peut aller que dans la seule case libre de la ligne.</p>`,
      frame: tR(2), spot: tR(2), ask: [20], strip: { check: tR(2) }, place: [20],
      anim: () => tSweep(tR(2)) }
  ] },
  { title: 'Règle 2 : les colonnes', beats: [
    { text: `<p>Même règle pour chaque <b>colonne</b> : les chiffres de 1 à 9, une seule fois chacun.</p>
        <p>Cette colonne n'a plus qu'une case vide.</p>`,
      frame: tC(7), spot: tC(7), ask: [52] },
    { text: `<p>De haut en bas : 6, 9, 3, 8, 7, 4, 2, 5… Il manque le <b>1</b>.</p>
        <p>Le 1 va donc dans la case vide : c'est la seule place qui lui reste dans la colonne.</p>`,
      frame: tC(7), spot: tC(7), ask: [52], strip: { check: tC(7) }, place: [52],
      anim: () => tSweep(tC(7)) }
  ] },
  { title: 'Règle 3 : les blocs', beats: [
    { text: `<p>Chaque <b>bloc 3×3</b> contient lui aussi les chiffres de 1 à 9, une seule fois chacun.</p>
        <p>Ce bloc a deux cases vides.</p>`,
      cam: tB(6), frame: tB(6), spot: tB(6), ask: [54, 74] },
    { text: `<p>Dans le bloc, on trouve 2, 5, 1, 3, 7, 9 et 4. Il manque le <b>6</b> et le <b>8</b>.</p>
        <p>Mais lequel va où ?</p>`,
      cam: tB(6), frame: tB(6), spot: tB(6), ask: [54, 74], strip: { check: tB(6) },
      anim: () => tSweep(tB(6), 0) },
    { text: `<p>Regarde la <b>ligne</b> de la case du haut : elle contient déjà un <b>6</b>. Le 6 ne peut donc pas aller dans cette case.</p>
        <p>Le 6 va forcément dans l'autre case vide du bloc, et le 8 prend la place qui reste.</p>`,
      cam: tUnion(tB(6), [59]), frame: tR(6), spot: tUnion(tB(6), tR(6)), ask: [54, 74], cause: [59], cross: { 54: 6 },
      strip: '<span class="eq">ligne : déjà un 6 → case du haut = <b>8</b>, case du bas = <b>6</b></span>', place: [74, 54] }
  ] },
  { title: 'Règle 4 : la somme des cages', beats: [
    { text: `<p>Voici ce qui fait le « Killer » : les chiffres d'une <b>cage</b>, additionnés, donnent le petit nombre écrit dans son coin.</p>
        <p>Cette cage vaut <b>13</b> et il lui manque un chiffre.</p>`,
      cam: tCage(13), spot: tCage(13), cage: tCage(13), ask: [13] },
    { text: `<p>La cage contient déjà 4 et 6, soit 10. Pour arriver à 13, il manque <b>3</b>.</p>
        <p>Aucun autre chiffre ne donne le bon total : le 3 est obligé d'aller là.</p>`,
      cam: tCage(13), spot: tCage(13), cage: tCage(13), ask: [13], place: [13],
      strip: '<span class="eq">13 − 4 − 6 = <b>3</b></span>',
      anim: async () => {
        tStrip('<span class="eq"><b>?</b> + 4 + 6 = 13</span>');
        await tWait(1500);
      } }
  ] },
  { title: 'Règle 5 : pas de répétition dans une cage', beats: [
    { text: `<p>Dans une cage, un chiffre ne se répète <b>jamais</b>.</p>
        <p>Cette cage fait <b>4</b> en 2 cases.</p>`,
      cam: tCage(32), spot: tCage(32), cage: tCage(32), ask: [32, 41] },
    { text: `<p>2 + 2 ferait bien 4… mais le 2 serait en double dans la cage : c'est interdit.</p>
        <p>La seule possibilité est donc <b>1 et 3</b>. Reste à savoir dans quel ordre.</p>`,
      cam: tCage(32), spot: tCage(32), cage: tCage(32), ask: [32, 41],
      strip: '<span class="eq"><s class="no">2 + 2</s> <span class="no">✗</span> &nbsp; 1 + 3 = 4 <span class="yes">✓</span></span>',
      anim: async () => {
        tStrip('<span class="eq">2 + 2 = 4 ?</span>');
        tShow({ text: '', cam: tCage(32), spot: tCage(32), cage: tCage(32), cross: { 32: 2, 41: 2 } });
        await tWait(1300);
        tStrip('<span class="eq"><s class="no">2 + 2</s> <span class="no">✗ le 2 serait répété</span></span>');
        await tWait(1500);
      } },
    { text: `<p>La <b>ligne</b> de la case du bas contient déjà un <b>1</b> : le 1 ne peut pas y aller.</p>
        <p>Le 1 va donc en haut, et le 3 en bas. Vérification : 1 + 3 = 4.</p>`,
      cam: tUnion(tCage(32), [38]), frame: tR(4), spot: tUnion(tCage(32), tR(4)), cage: tCage(32),
      ask: [32, 41], cause: [38], cross: { 41: 1 },
      strip: '<span class="eq">1 + 3 = <b>4</b> <span class="yes">✓</span></span>', place: [32, 41] }
  ] },
  { title: 'À toi de jouer', beats: [
    { text: `<p>Toutes les autres cases se trouvent avec ces mêmes règles : lignes, colonnes, blocs et cages.</p>
        <p>Et voilà la grille terminée !</p>`,
      place: 'rest', fast: true },
    { text: `<ul>
          <li><b>Jouer :</b> ${WEB ? 'clique sur une case, puis sur un chiffre du pavé (ou tape-le au clavier)' : 'touche une case, puis un chiffre du pavé'}.</li>
          <li><b>Notes</b>${WEB ? ' (touche N)' : ''} : écris des petits chiffres pour garder les possibilités en tête.</li>
          <li><b>Indice</b>${WEB ? ' (touche H)' : ''} : un conseil de raisonnement, jamais la réponse.</li>
          <li><b>Attention :</b> à <b>3 erreurs</b>, la partie est perdue.</li>
        </ul>`,
      playButton: true }
  ] }
];

/* ---------- état affiché ---------- */
export type Chip = '' | 'on' | 'miss';
export interface TutoView {
  step: number; beat: number; busy: boolean;
  vals: number[];
  spot: number[] | null; ask: number[]; cause: number[]; cross: Record<number, number>; cageHl: number[];
  frame: number[] | null;
  cam: { cells: number[] | null; maxZ?: number; dur: number };
  strip: Strip; chips: Chip[] | null;
  ping: number[];          // compteur par case : déclenche l'éclair « ping »
  pop: number[];           // compteur par case : déclenche l'apparition du chiffre
  won: number;             // > 0 : vague de victoire
}

const blank = (): TutoView => ({
  step: 0, beat: 0, busy: false, vals: TB.start.slice(), spot: null, ask: [], cause: [], cross: {}, cageHl: [], frame: null,
  cam: { cells: null, dur: 0.7 }, strip: undefined, chips: null, ping: new Array(81).fill(0), pop: new Array(81).fill(0), won: 0
});
export const useTuto = create<TutoView>(() => blank());
const get = useTuto.getState, set = useTuto.setState;

let run = 0;
let pingN = 0;

// Attente annulable : rejette si l'utilisateur a changé d'étape (ou passé l'animation) entre-temps.
function tWait(ms: number): Promise<void> {
  const t = run;
  return new Promise((res, rej) => setTimeout(() => (t === run ? res() : rej('skip')), ms));
}

function tPlaced(beat: Beat, vals: number[]): number[] {
  const p = beat.place;
  if (!p) return [];
  return p === 'rest' ? [...Array(81).keys()].filter(i => !vals[i]) : p;
}
// Valeurs affichées avant le beat (s, b) : départ + toutes les cases placées par les beats précédents.
function tValsBefore(s: number, b: number): number[] {
  const vals = TB.start.slice();
  for (let k = 0; k < TUTO.length; k++)
    for (let j = 0; j < TUTO[k].beats.length; j++) {
      if (k === s && j === b) return vals;
      tPlaced(TUTO[k].beats[j], vals).forEach(i => (vals[i] = TB.sol[i]));
    }
  return vals;
}

function tCam(cells: number[] | null | undefined, maxZ?: number, dur?: number) {
  set({ cam: { cells: cells && cells.length ? cells : null, maxZ, dur: dur == null ? 0.7 : dur } });
}

function tStrip(x: Strip) {
  if (!x || typeof x === 'string') { set({ strip: x, chips: null }); return; }
  // liste de contrôle 1-9 : chiffres présents barrés, chiffres manquants en couleur
  const vals = get().vals;
  const have = new Set(x.check.map(i => vals[i]).filter(Boolean));
  set({ strip: x, chips: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => (have.has(d) ? 'on' : x.live ? '' : 'miss')) });
}

// Affiche un état (beat) sans animation de placement.
function tShow(b: Partial<Beat>) {
  const vals = get().vals;
  set({
    spot: b.spot || null, ask: (b.ask || []).filter(i => !vals[i]), cause: b.cause || [], cross: b.cross || {},
    cageHl: b.cage || [], frame: b.frame && b.frame.length ? b.frame : null
  });
  tCam(b.cam);
}

function tPing(i: number) {
  const ping = get().ping.slice();
  ping[i] = ++pingN;
  set({ ping });
}

function tPut(i: number) {
  const vals = get().vals.slice(), pop = get().pop.slice(), cross = { ...get().cross };
  vals[i] = TB.sol[i];
  pop[i] = ++pingN;
  delete cross[i];
  set({ vals, pop, cross, ask: get().ask.filter(j => j !== i) });
}

// Balayage d'un groupe de cases : la caméra suit (si zoom > 0) et la liste 1-9 se coche au passage.
async function tSweep(cells: number[], zoom?: number) {
  tStrip({ check: [], live: true });
  for (const i of cells) {
    if (zoom !== 0) tCam([i], zoom || 2.2, 0.35);
    tPing(i);
    const v = get().vals[i];
    if (v) { const chips = get().chips!.slice(); chips[v - 1] = 'on'; set({ chips }); }
    await tWait(420);
  }
  set({ chips: get().chips!.map(c => (c === 'on' ? 'on' : 'miss')) });
  await tWait(700);
}

// Joue le beat courant : état du beat précédent → animation → état final → placements.
export async function tPlay() {
  const t = ++run, { step, beat } = get(), st = TUTO[step], b = st.beats[beat];
  const prev: Partial<Beat> = beat > 0 ? st.beats[beat - 1] : {};
  set({ vals: tValsBefore(step, beat), won: 0, pop: new Array(81).fill(0) });
  tShow(prev);
  tStrip(prev.strip);
  set({ busy: true });
  try {
    if (b.anim) await b.anim();
    tShow(b);
    tStrip(b.strip);
    const cells = tPlaced(b, get().vals);
    if (cells.length) {
      await tWait(b.fast ? 500 : 900);
      for (const i of cells) { tPut(i); await tWait(b.fast ? 45 : 650); }
      tShow(b);
      if (b.place === 'rest') {
        await tWait(500);
        set({ pop: new Array(81).fill(0), won: ++pingN });   // laisse place à la vague de victoire
        await tWait(1200);
      }
    }
  } catch (e) { if (e !== 'skip') throw e; return; }
  if (t === run) set({ busy: false });
}

// Termine tout de suite le beat en cours (état final, sans animation).
function tFinish() {
  run++;
  const { step, beat } = get();
  const b = TUTO[step].beats[beat];
  const vals = tValsBefore(step, beat);
  set({ busy: false, vals });
  tStrip(b.strip);   // liste 1-9 calculée avant les placements : les chiffres manquants restent en couleur
  tPlaced(b, vals).forEach(i => (vals[i] = TB.sol[i]));
  set({ vals: vals.slice(), won: b.place === 'rest' ? ++pingN : 0 });
  tShow(b);
}

export function tutoNext(onEnd: () => void) {
  if (get().busy) { tFinish(); return; }
  let { step, beat } = get();
  const st = TUTO[step];
  if (beat < st.beats.length - 1) beat++;
  else if (step < TUTO.length - 1) { step++; beat = 0; }
  else { onEnd(); return; }
  set({ step, beat });
  tPlay();
}

export function tutoPrev() {
  let { step, beat } = get();
  if (beat > 0) beat--;
  else if (step > 0) { step--; beat = TUTO[step].beats.length - 1; }
  else return;
  // retour en arrière : on affiche directement l'état final, sans rejouer l'animation
  set({ step, beat, won: 0 });
  tFinish();
}

export function tutoStart() {
  run++;
  set(blank());
  tPlay();
}
export function tutoStop() { run++; }
