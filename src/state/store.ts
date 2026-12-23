// État de l'application : partie en cours, interface (sélection, fenêtres, toasts) et partie en ligne.
// Reprend une à une les fonctions de l'ancien index.html (mêmes règles, mêmes textes, mêmes clés de sauvegarde).
import { create } from 'zustand';

import {
  createGame, dailyElapsed, fmtMs, fmtTime, isResumable, MAX_MISTAKES, rankTxt, type DailyInfo, type Game
} from '@/games/killer/game';
import { generatePuzzle } from '@/games/killer/generator';
import { buildHint, type HintStep } from '@/games/killer/hints';
import { LEVEL_NAMES, type Level } from '@/games/killer/types';
import { colOf as COLOF, PEERS, rowOf as ROWOF } from '@/games/sudoku/grid';
import { api, ApiError } from '@/online/api';
import { API_URL } from '@/online/config';
import { kvGet, kvSet, secretGet, secretSet } from '@/storage/kv';
import type { SelStyle } from '@/theme/selection';

/* ---------- clés de sauvegarde (identiques au site) ---------- */
export const K_SAVE = 'killer-sudoku-save-v1', K_BEST = 'killer-sudoku-best-v1', K_OPTS = 'killer-sudoku-opts-v1';
export const K_DAILY = 'killer-sudoku-daily-v1', K_PLAYER = 'killer-sudoku-player-v1', K_INTRO = 'killer-sudoku-intro-v1';
export const K_SCORES = 'killer-sudoku-scores-v1';   // temps classés pas encore envoyés (absent de l'ancien site)

export type ThemeOpt = 'auto' | 'light' | 'dark';
export interface Opts { highlightSame: boolean; autoClean: boolean; colors: boolean; theme: ThemeOpt; selStyle?: Partial<SelStyle> }
export interface Player { name: string; token: string }
interface Me { name: string; date: string; daily: { level: Level; status: 'none' | 'started' | 'won' | 'lost'; timeMs?: number } | null }
export interface HintState { sig: string; steps: HintStep[]; step: number; level: 1 | 2 }
/** Gravité d'une fenêtre : simple information, conséquence à connaître, perte définitive. Donne sa couleur (voir Modals.tsx). */
export type Severity = 'info' | 'warn' | 'danger';
export interface ConfirmOpts { level?: Severity; title?: string; text?: string | string[]; ok?: string; cancel?: string; focusCancel?: boolean }
export interface BoardRow { cls: string; rk: string | number; name: string; time: string; extra?: string }
export type BoardTab = 'daily' | Level;
/** Fenêtres et feuilles : une seule ouverte à la fois. 'end' = écran de fin de partie ; 'levels', 'menu',
 *  'settings' et 'account' sont des feuilles qui montent du bas de l'écran ; 'selection' s'ouvre dans l'écran de partie. */
export type ModalName = 'end' | 'levels' | 'menu' | 'settings' | 'account' | 'selection' | 'name' | 'confirm';
/** Ce qu'affiche l'écran de fin de partie. */
export interface EndInfo {
  kind: 'won' | 'lost'; daily: boolean; level: Level; seconds: number; best: string; record: boolean;
  mistakes: number; hints: number; progress: string;
  rank: number | null; total: number | null;   // grille du jour : place donnée par le serveur
  note: string;                                // précision éventuelle (envoi du temps, erreur réseau…)
}
/** Résumé de la grille du jour, tiré du classement du jour. */
export interface DailyInfoPublic { date: string; level: Level }

/** Dates courtes écrites à la main : même rendu sur web, Android et iOS, sans dépendre d'Intl. */
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
/** « 2026-12-18 » -> « ven. 18 déc. » */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}

/** Temps d'une partie classée gagnée, gardé tant que le serveur ne l'a pas reçu. */
interface PendingScore { id: number; level: Level; timeMs: number; grid: number[] }

interface History { v: number[]; n: number[]; h: number[]; cn?: { k: number; txt: string } }

export interface State {
  G: Game | null;
  parked: Game | null;        // partie libre mise de côté pendant la grille du jour (sa sauvegarde reste dans K_SAVE)
  sel: number;
  notesMode: boolean;
  noteOpen: boolean;          // bloc-notes de cage déplié (téléphone)
  generating: boolean;
  genText: string;
  uiLevel: Level;             // niveau de la grille affichée ou en cours de génération
  H: HintState | null;
  opts: Opts;
  modal: ModalName | null;
  genDaily: boolean;          // la grille en cours de génération est celle du jour
  end: EndInfo | null;
  best: Partial<Record<Level, number>>;   // records personnels sans indice (secondes)
  dailyInfo: DailyInfoPublic | null;
  confirm: ConfirmOpts | null;
  toast: { msg: string; n: number; show: boolean };
  entry: { cell: number; n: number }; // dernière saisie, hors sauvegarde
  tutoOpen: boolean;
  // en ligne
  player: Player | null;
  me: Me | null;
  meErr: string;
  unsent: string | null;      // date de la grille du jour terminée dont le résultat n'est pas encore envoyé
  inviteNeeded: boolean;
  nameStep: 'name' | 'intro';
  introTitle: string;
  nameErr: string;
  joining: boolean;
  deleting: boolean;
  board: { tab: BoardTab; rows: BoardRow[] | null; message: string; sub: string };
}

const defaultOpts: Opts = { highlightSame: true, autoClean: true, colors: false, theme: 'light' };

// Les anciennes préférences (style, affichage des erreurs) disparaissent à la prochaine sauvegarde des réglages.
function loadOptions(): Opts {
  const saved = kvGet<Partial<Opts> & { style?: string; showErrors?: boolean }>(K_OPTS, {});
  const opts = { ...defaultOpts, ...saved };
  delete opts.style;
  delete opts.showErrors;
  return opts;
}

/** Grille du jour terminée dont le résultat n'est pas encore arrivé au serveur. */
function unsentDaily(): Game | null {
  const s = kvGet<Game | null>(K_DAILY, null);
  return s && s.daily && s.finished && !s.daily.sent ? s : null;
}

// Première visite : rien n'est encore enregistré (lu avant que la partie ne soit sauvegardée).
const FIRST_VISIT = kvGet(K_INTRO, null) == null && kvGet(K_SAVE, null) == null && secretGet(K_PLAYER, null) == null;

export const useStore = create<State>()(() => ({
  G: null, parked: null, sel: -1, notesMode: false, noteOpen: false, generating: false, genText: '', uiLevel: 'easy',
  H: null,
  opts: loadOptions(),
  modal: null,
  genDaily: false,
  end: null,
  best: kvGet<Partial<Record<Level, number>>>(K_BEST, {}),
  dailyInfo: null,
  confirm: null,
  toast: { msg: '', n: 0, show: false },
  entry: { cell: -1, n: 0 },
  tutoOpen: false,
  player: secretGet<Player | null>(K_PLAYER, null),
  me: null, meErr: '', unsent: unsentDaily()?.daily?.date ?? null, inviteNeeded: false,
  nameStep: 'name', introTitle: 'Bienvenue !', nameErr: '', joining: false, deleting: false,
  board: { tab: 'daily', rows: null, message: 'Chargement…', sub: '' }
}));

const get = useStore.getState;
const set = useStore.setState;

/* ---------- module : état qui ne s'affiche pas ---------- */
let history: History[] = [];
let confirmDone: ((v: boolean) => void) | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let introPending = FIRST_VISIT;
let namePrompted = false;
let boardSeq = 0;
export let boardAt = 0;
let reqId = 0;

/* ---------- sauvegarde ---------- */
export function save() {
  const G = get().G;
  if (!G) return;
  kvSet(G.daily ? K_DAILY : K_SAVE, G);
}

function setOpts(patch: Partial<Opts>) {
  const opts = { ...get().opts, ...patch };
  kvSet(K_OPTS, opts);
  set({ opts });
}
export const setOpt = (key: 'highlightSame' | 'autoClean' | 'colors', v: boolean) => setOpts({ [key]: v });
export const setTheme = (theme: ThemeOpt) => setOpts({ theme });
/** Réglages d'essai de la case sélectionnée ; null : retour aux valeurs par défaut. */
export const setSelStyle = (patch: Partial<SelStyle> | null) => setOpts({ selStyle: patch ? { ...get().opts.selStyle, ...patch } : undefined });

/** Copie modifiable de la partie (les tableaux changent à chaque coup, la solution et les cages jamais). */
function draft(): Game {
  const G = get().G!;
  return { ...G, values: G.values.slice(), notes: G.notes.slice(), hinted: G.hinted.slice(), cageNotes: { ...G.cageNotes } };
}
/** La partie g est-elle toujours celle affichée ? (la solution identifie une partie) */
const isCurrent = (g: Game) => get().G?.solution === g.solution;
/** Partie libre du joueur : affichée, ou mise de côté pendant la grille du jour. */
export const freeGame = (s: Pick<State, 'G' | 'parked'>) => s.G && !s.G.daily ? s.G : s.parked;
/** À mettre de côté quand la grille du jour prend la place de la partie affichée. */
function toPark(): Game | null {
  save();   // le chrono n'est enregistré que toutes les 5 s
  const g = freeGame(get());
  return g && !g.finished ? g : null;
}

/* ---------- génération ---------- */
export function requestPuzzle(level: Level, o: { seed?: number; daily?: DailyInfo } = {}) {
  const id = ++reqId, t0 = Date.now();
  set({
    generating: true, genDaily: !!o.daily, uiLevel: level,
    genText: o.daily ? 'Génération de la grille du jour (' + LEVEL_NAMES[level] + ')…' : 'Génération d\'une grille ' + LEVEL_NAMES[level] + '…'
  });
  // Laisse l'écran « Génération… » s'afficher avant le calcul (fil JS occupé pendant la génération).
  setTimeout(() => {
    if (id !== reqId) return;
    const p = generatePuzzle(level, o.seed);
    if (id !== reqId) return;
    if (o.daily) o.daily.genMs = Date.now() - t0;
    set({ generating: false });
    startGame(createGame(p, o.daily));
  }, 40);
}

function startGame(G: Game) {
  if (G.daily) G.elapsed = dailyElapsed(G);
  const parked = G.daily ? toPark() : null;
  history = [];
  set({ G, parked, sel: -1, H: null, entry: { cell: -1, n: 0 } });
  save();
  if (!G.daily) openRankedGame(G);   // partie classique : le serveur l'ouvre pour qu'elle compte au classement
}

export function restore(): boolean {
  const s = kvGet<Game | null>(K_SAVE, null);
  if (isResumable(s)) {
    s.hinted = s.hinted || new Array(81).fill(0);
    s.cageNotes = s.cageNotes || {};
    s.daily = null;
    set({ G: s, parked: null, uiLevel: s.level, entry: { cell: -1, n: 0 } });
    return true;
  }
  if (s && (s as Game).level) set({ uiLevel: (s as Game).level });
  return false;
}

/** Reprend la partie libre mise de côté pendant la grille du jour. */
export function resumeParked() {
  const g = get().parked;
  if (!g) return;
  history = [];
  set({ G: g, parked: null, sel: -1, H: null, uiLevel: g.level, entry: { cell: -1, n: 0 } });
}

/** Au lancement : retrouve la partie sauvegardée (bouton « Reprendre » de l'accueil). */
export function boot() { if (!get().G) restore(); }

/* ---------- actions de jeu ---------- */
export function canEdit() {
  const { G, generating } = get();
  return !!G && !G.finished && !generating;
}

export function select(i: number) {
  if (get().generating || get().sel === i) return;
  set({ sel: i });
}

export function unselect() { if (get().sel >= 0) set({ sel: -1 }); }

function pushHistory(G: Game) {
  history.push({ v: G.values.slice(), n: G.notes.slice(), h: G.hinted.slice() });
  if (history.length > 300) history.shift();
}

function place(G: Game, cageOf: (i: number) => number, i: number, d: number) {
  G.values[i] = d;
  G.notes[i] = 0;
  if (get().opts.autoClean && d) {
    const bit = ~(1 << (d - 1));
    for (const j of PEERS[i]) G.notes[j] &= bit;
    for (const j of G.cages[cageOf(i)].cells) G.notes[j] &= bit;
  }
}

const cageOfIn = (G: Game) => (i: number) => G.cages.findIndex(cg => cg.cells.includes(i));

// Une cage entièrement remplie avec les bons chiffres n'a plus besoin de sa note : on l'efface.
// Le texte est gardé dans le dernier pas de l'historique, pour qu'« Annuler » le rende.
function dropNoteIfCageDone(G: Game, k: number) {
  if (!G.cageNotes || !G.cageNotes[k]) return;
  if (!G.cages[k].cells.every(j => G.values[j] === G.solution[j])) return;
  const last = history[history.length - 1];
  if (last) last.cn = { k, txt: G.cageNotes[k] };
  delete G.cageNotes[k];
}

export function input(d: number) {
  const { sel, notesMode } = get();
  if (!canEdit() || sel < 0 || get().G!.givens[sel]) return;
  const G = draft();
  if (notesMode) {
    if (G.values[sel]) return;
    pushHistory(G);
    G.notes[sel] ^= 1 << (d - 1);
  } else {
    pushHistory(G);
    G.hinted[sel] = 0;
    if (G.values[sel] === d) G.values[sel] = 0;
    else if (d !== G.solution[sel]) {
      // erreur : le chiffre reste affiché en rouge, sans nettoyer les notes
      G.values[sel] = d;
      G.mistakes = (G.mistakes || 0) + 1;
      if (G.mistakes >= MAX_MISTAKES) { afterChange(G, sel); lose(); return; }
      toast(`Erreur ${G.mistakes}/${MAX_MISTAKES}`);
    } else {
      const cageOf = cageOfIn(G);
      place(G, cageOf, sel, d);
      dropNoteIfCageDone(G, cageOf(sel));
    }
  }
  afterChange(G, !notesMode && G.values[sel] ? sel : -1);
}

export function erase() {
  const { sel } = get();
  if (!canEdit() || sel < 0) return;
  const G0 = get().G!;
  if (G0.givens[sel]) return;
  if (!G0.values[sel] && !G0.notes[sel]) return;
  const G = draft();
  pushHistory(G);
  G.values[sel] = 0; G.notes[sel] = 0; G.hinted[sel] = 0;
  afterChange(G);
}

export function undo() {
  if (!canEdit() || !history.length) return;
  const h = history.pop()!;
  const G = draft();
  G.values = h.v; G.notes = h.n; G.hinted = h.h;
  if (h.cn) G.cageNotes[h.cn.k] = h.cn.txt;   // note effacée par ce coup (cage complétée) : on la rend
  afterChange(G);
}

function afterChange(G: Game, cell = -1) {
  const H = get().H;
  set({ G, entry: { cell, n: get().entry.n + 1 }, H: H && H.sig !== G.values.join('') ? null : H });
  save();
  if (G.values.every((v, i) => v === G.solution[i])) win();
}

export function toggleNotes() { set({ notesMode: !get().notesMode }); }

/** Une seconde de plus au chrono (partie classique). */
export function tick() {
  const G = get().G;
  if (!G) return;
  const g = { ...G, elapsed: G.elapsed + 1 };
  set({ G: g });
  if (g.elapsed % 5 === 0) save();
}
/** Chrono de la grille du jour recalculé depuis l'heure serveur. */
export function tickDaily() {
  const G = get().G;
  if (!G || !G.daily || G.finished || get().generating) return;
  const e = dailyElapsed(G);
  if (e !== G.elapsed) set({ G: { ...G, elapsed: e } });
}

/* ---------- bloc-notes de cage ---------- */
export function setCageNote(k: number, txt: string) {
  const G0 = get().G;
  if (!G0 || k < 0 || G0.finished) return;
  const G = { ...G0, cageNotes: { ...G0.cageNotes } };
  if (txt.trim()) G.cageNotes[k] = txt; else delete G.cageNotes[k];
  set({ G });
  save();
}
/** Longueur maximale d'une note de cage. */
export const NOTE_MAX = 500;
export const openNote = () => set({ noteOpen: true });
export const closeNote = () => { if (get().noteOpen) set({ noteOpen: false }); };
/** Touche du bloc-notes, pour la cage de la case choisie ; null : efface le dernier caractère. */
export function typeNote(ch: string | null) {
  const { G, sel } = get();
  if (!G || sel < 0) return;
  const k = cageOfIn(G)(sel), txt = G.cageNotes?.[k] || '';
  setCageNote(k, ch === null ? Array.from(txt).slice(0, -1).join('') : (txt + ch).slice(0, NOTE_MAX));
}

/* ---------- indices ---------- */
export function hint() {
  if (!canEdit()) return;
  const G0 = get().G!;
  if (G0.daily) { toast('Pas d\'indice sur la grille du jour'); return; }
  const sig = G0.values.join('');
  let H = get().H;
  if (!H || H.sig !== sig) {
    H = { sig, steps: buildHint({ cages: G0.cages, values: G0.values, solution: G0.solution }), step: 0, level: 1 };
    const G = { ...G0, hints: G0.hints + 1 };
    set({ G, H });
    save();
    return;
  }
  if (H.level === 1) H = { ...H, level: 2 };
  else if (H.step < H.steps.length - 1) H = { ...H, step: H.step + 1, level: 1 };
  set({ H });
}
/** Replie le détail de l'indice (retour à la première explication de l'étape). */
export function hintLess() { const H = get().H; if (H) set({ H: { ...H, level: 1 } }); }
export function clearHint() { set({ H: null }); }

/* ---------- fin de partie ---------- */
function endInfo(G: Game, kind: EndInfo['kind'], o: Partial<EndInfo> = {}): EndInfo {
  const best = get().best[G.level];
  return {
    kind, daily: !!G.daily, level: G.level, seconds: G.elapsed, best: best ? fmtTime(best) : '—', record: false,
    mistakes: G.mistakes || 0, hints: G.hints, rank: null, total: null, note: '',
    progress: Math.round(100 * G.values.filter((v, i) => v && v === G.solution[i]).length / 81) + ' %', ...o
  };
}

function win() {
  const G = { ...get().G!, finished: true };
  set({ G, sel: -1 });
  if (G.daily) { dailyWin(G); return; }
  const best = { ...get().best }, old = best[G.level];
  const record = G.hints === 0 && !G.replayed && (!old || G.elapsed < old);
  if (record) { best[G.level] = G.elapsed; kvSet(K_BEST, best); }
  save();
  set({ best });
  set({ end: endInfo(G, 'won', { record, note: G.replayed ? 'Grille recommencée : elle ne compte ni pour les records ni pour le classement.'
    : G.hints ? 'Les records ne comptent que sans indice.' : '' }) });
  setTimeout(() => showModal('end'), 900);
  if (G.hints === 0 && !G.replayed) submitScore(G);
}

function lose() {
  const G = { ...get().G!, finished: true, lost: true };
  set({ G, sel: -1, toast: { ...get().toast, show: false } });
  save();
  set({ end: endInfo(G, 'lost', {
    note: G.daily ? `${MAX_MISTAKES} erreurs : ta grille du jour est terminée. Reviens demain !` : `${MAX_MISTAKES} erreurs sur cette grille. Tu peux la retenter ou en lancer une nouvelle.`
  }) });
  if (G.daily) sendDailyFinish(G).catch((e: Error) => toast('Résultat non envoyé : ' + e.message));
  setTimeout(() => showModal('end'), 500);
}

// Recommencer la grille (écran de défaite, ou menu de la partie : là, on demande confirmation s'il y a des coups à perdre)
export async function restart() {
  const { G: G1, generating } = get();
  if (!G1 || generating) return;
  if (G1.daily) { toast('La grille du jour ne se recommence pas'); return; }
  if (hasProgress() && !await askConfirm({
    level: 'danger', title: 'Recommencer la grille ?', ok: 'Recommencer', text: ['Tes chiffres et tes notes seront effacés.', 'La grille ne comptera plus pour les records ni pour le classement.']
  })) return;
  const G0 = get().G;
  if (!G0 || !isCurrent(G1)) return;
  closeModal();
  const G: Game = {
    ...G0, values: G0.givens.slice(), notes: new Array(81).fill(0), hinted: new Array(81).fill(0),
    elapsed: 0, hints: 0, mistakes: 0, finished: false, lost: false, replayed: true
  };
  delete G.ranked;   // la grille est déjà connue : son temps ne vaut plus rien
  history = [];
  set({ G, H: null, entry: { cell: -1, n: 0 } });
  save();
}

/** Abandonner la partie libre (menu de la partie) : elle est effacée, l'écran de partie revient à l'accueil. */
export async function abandon(): Promise<void> {
  const G = get().G;
  if (!G || G.daily) return;
  if (hasProgress() && !await askConfirm({
    level: 'danger', title: 'Abandonner la partie ?', ok: 'Abandonner', text: `Ta grille ${LEVEL_NAMES[G.level]} en cours sera perdue.`
  })) return;
  if (!isCurrent(G)) return;
  closeModal();
  history = [];
  kvSet(K_SAVE, null);
  set({ G: null, sel: -1, H: null });
}

/** Quelque chose à perdre : un chiffre posé, une note ou une note de cage. */
export const progressOf = (G: Game | null) => !!G && !G.finished
  && (G.values.some((v, i) => v !== G.givens[i]) || G.notes.some(n => n > 0) || Object.keys(G.cageNotes || {}).length > 0);
export const hasProgress = () => progressOf(get().G);

/** Nouvelle partie. warned : la perte de la partie en cours est déjà annoncée (feuille des niveaux). Faux si le joueur renonce. */
export async function newGame(level?: Level, warned = false): Promise<boolean> {
  const G = get().G, free = freeGame(get());
  const lost = free && progressOf(free) ? `Ta grille ${LEVEL_NAMES[free.level]} en cours sera perdue.` : '';
  const next = level || (G ? G.level : 'easy');
  const go = level && G && level !== G.level ? 'Passer en ' + LEVEL_NAMES[level] : 'Nouvelle partie';
  if (warned) { /* rien à demander */ }
  else if (G && G.daily && !G.finished) {
    if (!await askConfirm({
      level: 'warn', title: 'Quitter la grille du jour ?', ok: go,
      text: ['Le chrono continue de tourner pendant ton absence.', 'Tu pourras la reprendre avec le bouton « Grille du jour ».'].concat(lost || [])
    })) return false;
  } else if (lost && !await askConfirm({
    level: 'danger', title: 'Abandonner la partie ?', ok: go,
    text: [lost, `Une nouvelle grille ${LEVEL_NAMES[next]} va être générée.`]
  })) return false;
  closeModal();
  closeTuto();
  requestPuzzle(next);
  return true;
}

/* ---------- fenêtres et toasts ---------- */
export function showModal(m: ModalName) { set({ modal: m }); }

// Fermer une fenêtre (Échap, clic à côté, autre fenêtre) annule une confirmation en attente.
export function closeModal() {
  set({ modal: null });
  if (confirmDone) confirmDone(false);
}

// Confirmation au style du site : await askConfirm({...}) -> true / false.
export function askConfirm(o: ConfirmOpts): Promise<boolean> {
  if (confirmDone) confirmDone(false);   // une seule question à la fois
  set({ confirm: o, modal: 'confirm' });
  return new Promise(res => {
    confirmDone = v => { confirmDone = null; if (get().modal === 'confirm') set({ modal: null }); res(v); };
  });
}
export function answerConfirm(v: boolean) { if (confirmDone) confirmDone(v); else closeModal(); }

export function toast(msg: string) {
  set({ toast: { msg, n: get().toast.n + 1, show: true } });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => set({ toast: { ...get().toast, show: false } }), 2200);
}

/* ---------- tutoriel (ouverture / fermeture ; contenu dans src/tutorial) ---------- */
export function openTuto() { closeModal(); set({ tutoOpen: true, sel: -1, H: null }); }
export function closeTuto() { if (get().tutoOpen) set({ tutoOpen: false }); }

/* =====================================================================
   EN LIGNE : pseudo, grille du jour, classements (API : server/worker.js)
   ===================================================================== */
const token = () => get().player?.token ?? null;

export function openNameModal() {
  if (!API_URL || get().player || get().tutoOpen) return;
  closeModal();
  set({ nameErr: '', nameStep: 'name', modal: 'name' });
}

// Accueil de la première visite : d'abord le pseudo, puis, dans la même fenêtre, la proposition du tutoriel.
function showIntroStep(name?: string) {
  introPending = false;
  kvSet(K_INTRO, 1);
  set({ nameStep: 'intro', introTitle: name ? 'Bienvenue ' + name + ' !' : 'Bienvenue !', modal: 'name' });
}
function openIntroIfFirst() {
  if (introPending && !get().tutoOpen && !get().modal) showIntroStep();
}
// « Plus tard », retour ou clic à côté de la fenêtre de pseudo : à la première visite, on enchaîne sur le tutoriel.
export function nameDismiss() {
  if (introPending && get().nameStep === 'name') showIntroStep();
  else closeModal();
}

/** Oublie la grille du jour gardée sur l'appareil ; si elle est affichée, on revient à la partie classique. */
function forgetDaily() {
  set({ unsent: null });
  kvSet(K_DAILY, null);
  if (!get().G?.daily) return;
  history = [];
  set({ G: null, parked: null, sel: -1, H: null });
  restore();
}

/** Le compte n'existe plus : l'appareil oublie le pseudo, la grille du jour et les temps en attente. */
function forgetAccount() {
  set({ player: null, me: null, meErr: '' });
  secretSet(K_PLAYER, null);
  kvSet(K_SCORES, null);
  forgetDaily();
  const G = get().G;
  if (G && G.ranked) {
    const g = { ...G };
    delete g.ranked;   // la partie classique continue, hors classement
    set({ G: g });
    save();
  }
}

export async function refreshOnline() {
  if (!API_URL) { openIntroIfFirst(); return; }
  if (!get().player) {
    let reachable = false;
    try { set({ inviteNeeded: !!(await api('')).invite }); reachable = true; } catch {}
    // serveur joignable, aucun pseudo : on le propose (une seule fois, sans couvrir une fenêtre déjà ouverte)
    if (reachable && !get().player && !namePrompted && !get().tutoOpen && !get().modal) { namePrompted = true; openNameModal(); }
    else if (!reachable) openIntroIfFirst();
    return;
  }
  const asked = token();
  try {
    const me = await api<Me>('/me', { token: asked });
    if (token() !== asked) return;   // compte changé entre-temps
    set({ me, meErr: '' });
  } catch (e) {
    if (token() !== asked) return;
    const err = e as ApiError;
    if (err.status === 401) forgetAccount();
    set({ meErr: err.message });   // panne passagère : le dernier état connu (me) reste affiché
    return;
  }
  resendPendingDaily();
  resendPendingScores();
}

// Inscription en cours : le jeton est proposé par le serveur, puis renvoyé à chaque essai du même pseudo.
// Si la réponse se perd, l'essai suivant retrouve le compte déjà créé au lieu d'un pseudo « déjà pris ».
let signup: { name: string; token?: string } | null = null;

export async function joinOnline(rawName: string, invite: string) {
  const name = rawName.trim().replace(/\s+/g, ' ');
  set({ nameErr: '' });
  if (name.length < 2) { set({ nameErr: 'Au moins 2 caractères.' }); return; }
  set({ joining: true });
  try {
    if (signup?.name !== name) signup = { name, token: (await api<{ token?: string }>('')).token };
    const r = await api<Player>('/register', { method: 'POST', body: { name, invite: invite.trim(), token: signup.token } });
    signup = null;
    const player = { name: r.name, token: r.token };
    secretSet(K_PLAYER, player);
    set({ player });
    if (introPending) showIntroStep(r.name);   // première visite : la fenêtre propose ensuite le tutoriel
    else { closeModal(); toast('Bienvenue ' + r.name + ' !'); }
    // partie classique pas encore commencée : elle compte au classement dès maintenant
    const G = get().G;
    if (G && !G.daily && !G.ranked && !G.replayed && !G.finished && !get().generating && !hasProgress()) {
      const g = { ...G, elapsed: 0 };
      set({ G: g });
      openRankedGame(g);
    }
    refreshOnline();
    loadBoard(null, true);
  } catch (e) {
    set({ nameErr: (e as Error).message });
  } finally {
    set({ joining: false });
  }
}

// Réglages › Mon compte › « Supprimer mon compte » : après confirmation, le serveur efface le joueur
// et tous ses résultats (/account/delete), puis l'appareil oublie le pseudo et la grille du jour.
export async function deleteMyAccount() {
  const player = get().player;
  if (!player) return;
  const name = player.name;
  if (!await askConfirm({
    level: 'danger', title: 'Supprimer ton compte ?', focusCancel: true, ok: 'Supprimer définitivement',
    text: [`Le pseudo « ${name} » et tous tes résultats (grilles du jour, meilleurs temps) seront effacés des classements.`,
      'Cette action est irréversible.']
  })) return;
  if (!get().player || get().player!.name !== name) return;
  set({ deleting: true });
  try {
    await api('/account/delete', { method: 'POST', token: player.token, body: { name } });
  } catch (e) {
    if ((e as ApiError).status !== 401) { toast((e as Error).message); return; }   // 401 : le compte n'existe déjà plus
  } finally {
    set({ deleting: false });
  }
  forgetAccount();
  loadBoard(null, true);
  toast('Compte supprimé');
}

/** Ouvre ou reprend la grille du jour. Vrai si la partie est prête à être affichée. */
export async function startDaily(): Promise<boolean> {
  if (!get().player) { openNameModal(); return false; }
  if (get().generating) return false;
  const me = get().me;
  if (dailyState(get()).state === 'playing') return true;   // déjà en mémoire : on y retourne
  const pending = unsentDaily();
  if (pending) {
    // grille terminée, résultat pas encore reçu : on l'envoie, sans jamais relancer la même grille
    const old = !!me && me.date !== pending.daily!.date;   // celle d'un jour passé n'empêche pas de jouer
    try {
      await sendDailyFinish(pending);
      if (!old) { toast('Résultat de la grille du jour envoyé'); return false; }
    } catch (e) {
      if (!old || isOutage(e)) { toast((e as Error).message); refreshOnline(); return false; }
    }
  }
  const resuming = me && me.daily && me.daily.status === 'started';
  const G0 = get().G;
  if (!resuming) {
    const lvl = me && me.daily && me.daily.level ? ' (' + LEVEL_NAMES[me.daily.level] + ')' : '';
    if (!await askConfirm({
      level: 'info', title: 'Grille du jour' + lvl, ok: 'C\'est parti !',
      text: ['Un seul essai : le chrono démarre tout de suite et ne s\'arrête pas.', 'Pas d\'indice, 3 erreurs maximum.']
        .concat(!G0 || !hasProgress() ? [] : G0.daily ? [`Ta grille du ${shortDate(G0.daily.date)} sera abandonnée.`]
          : ['Ta partie libre est gardée : tu la reprendras ensuite.'])
    })) return false;
  }
  if (get().generating) return false;
  let r: { date: string; level: Level; seed: number; startedAt: number; now: number };
  try {
    r = await api('/daily/start', { method: 'POST', token: token() });
  } catch (e) {
    toast((e as Error).message);
    refreshOnline();
    return false;
  }
  const offset = r.now - Date.now();
  const saved = kvGet<Game | null>(K_DAILY, null);
  closeModal();
  if (saved && saved.daily && saved.daily.date === r.date && Array.isArray(saved.solution) && !saved.finished) {
    // reprise : même grille, mêmes chiffres, le chrono serveur continue
    const G: Game = { ...saved, daily: { ...saved.daily, startedAt: r.startedAt, offset }, hinted: saved.hinted || new Array(81).fill(0), cageNotes: saved.cageNotes || {} };
    G.elapsed = dailyElapsed(G);
    const parked = toPark();
    history = [];
    set({ G, parked, sel: -1, H: null, uiLevel: G.level, entry: { cell: -1, n: 0 } });
    save();
  } else {
    requestPuzzle(r.level, { seed: r.seed, daily: { date: r.date, startedAt: r.startedAt, offset, genMs: 0, sent: false } });
  }
  const m = get().me;
  if (m) set({ me: { ...m, daily: { ...(m.daily || { level: r.level }), status: 'started' } } });
  return true;
}

interface DailyResult { timeMs: number; rank: number; total: number }
let dailySending: { date: string; done: Promise<DailyResult> } | null = null;

/** Envoie la fin de la grille du jour g (gagnée ou perdue). Un seul envoi à la fois : un second appel attend le premier. */
function sendDailyFinish(g: Game): Promise<DailyResult> {
  const date = g.daily!.date;
  if (dailySending?.date === date) return dailySending.done;
  set({ unsent: date });
  const done = postDailyFinish(g).finally(() => { dailySending = null; });
  dailySending = { date, done };
  return done;
}

async function postDailyFinish(g: Game): Promise<DailyResult> {
  const d = g.daily!;
  const markSent = () => {
    const s = { ...g, daily: { ...d, sent: true } };
    if (get().unsent === d.date) set({ unsent: null });
    if (kvGet<Game | null>(K_DAILY, null)?.daily?.date === d.date) kvSet(K_DAILY, s);
    const G = get().G;
    if (G?.daily?.date === d.date && G.finished) set({ G: { ...G, daily: { ...G.daily, sent: true } } });
  };
  try {
    const r = await api('/daily/finish', { method: 'POST', token: token(), body: {
      date: d.date, won: !g.lost, grid: g.lost ? undefined : g.values, genMs: d.genMs || 0, mistakes: g.mistakes || 0,
      timeMs: g.elapsed * 1000   // sert seulement si l'envoi arrive en retard (coupure réseau)
    } });
    markSent();
    refreshOnline();
    loadBoard('daily', true);   // le joueur voit tout de suite sa place
    return r;
  } catch (e) {
    const st = (e as ApiError).status;
    if (st === 409 || st === 404) markSent();
    throw e;
  }
}

// Fin de grille du jour non transmise (coupure réseau) : nouvel essai dès que le serveur répond.
function resendPendingDaily() {
  const s = unsentDaily();
  if (!s || dailySending) return;
  sendDailyFinish(s).then(() => toast('Résultat de la grille du jour envoyé')).catch(() => {});
}

async function dailyWin(g: Game) {
  save();
  set({ end: endInfo(g, 'won', { note: 'Envoi du temps…' }) });
  const patch = (p: Partial<EndInfo>) => { const e = get().end; if (e && e.daily) set({ end: { ...e, ...p } }); };
  setTimeout(() => showModal('end'), 900);
  try {
    const r = await sendDailyFinish(g);
    patch({ seconds: Math.floor(r.timeMs / 1000), rank: r.rank, total: r.total, note: '' });
  } catch (e) {
    const err = e as ApiError;
    patch({ note: 'Temps non envoyé : ' + err.message + (err.status === 0 ? ' Nouvel essai dès le retour du réseau.' : '') });
  }
}

// Nouvelle partie classique : le serveur l'ouvre et note l'heure de départ (g.ranked = numéro de partie).
// Sans réponse (hors ligne, quota atteint), la partie se joue normalement mais ne compte pas au classement.
async function openRankedGame(g: Game) {
  try {
    if (!API_URL || !get().player || g.daily) return;
    const r = await api<{ id: number }>('/game/start', { method: 'POST', token: token(), body: { level: g.level } });
    const { G, parked } = get();
    if (G && isCurrent(g)) { set({ G: { ...G, ranked: r.id } }); save(); }
    else if (parked && parked.solution === g.solution) {   // mise de côté entre-temps
      const p = { ...parked, ranked: r.id };
      set({ parked: p }); kvSet(K_SAVE, p);
    }
  } catch (e) {
    if ((e as ApiError).status === 429) toast((e as Error).message);
  }
}

const pendingScores = () => kvGet<PendingScore[]>(K_SCORES, []);
const scoresSending = new Set<number>();

/** Envoie un temps classé. Il quitte la file une fois reçu ou refusé pour de bon ; en cas de panne, il y reste. */
async function sendScore(p: PendingScore): Promise<{ best: number; rank: number }> {
  const drop = () => kvSet(K_SCORES, pendingScores().filter(x => x.id !== p.id));
  scoresSending.add(p.id);
  try {
    const r = await api<{ best: number; rank: number }>('/game/finish', { method: 'POST', token: token(), body: { id: p.id, timeMs: p.timeMs, grid: p.grid } });
    drop();
    if (get().board.tab === p.level) loadBoard(null, true);
    return r;
  } catch (e) {
    if (!isOutage(e)) drop();
    throw e;
  } finally {
    scoresSending.delete(p.id);
  }
}
/** Panne passagère (réseau, serveur, trop de requêtes) : un nouvel essai peut réussir. */
const isOutage = (e: unknown) => { const st = (e as ApiError).status; return !st || st === 429 || st >= 500; };

async function resendPendingScores() {
  for (const p of pendingScores()) {
    if (scoresSending.has(p.id)) continue;
    try {
      const r = await sendScore(p);
      toast(`Temps ${LEVEL_NAMES[p.level]} envoyé : ${rankTxt(r.rank)} au classement`);
    } catch (e) {
      if (isOutage(e)) return;
    }
  }
}

// Partie classique gagnée sans indice : envoi du temps au classement du niveau.
async function submitScore(g: Game) {
  if (!API_URL || !get().player || g.daily) return;
  if (!g.ranked) { setTimeout(() => toast('Partie non classée (serveur injoignable au début de la partie)'), 1200); return; }
  const p: PendingScore = { id: g.ranked, level: g.level, timeMs: g.elapsed * 1000, grid: g.values };
  kvSet(K_SCORES, [...pendingScores().filter(x => x.id !== p.id), p].slice(-20));   // gardé avant l'envoi : l'app peut être fermée
  try {
    const r = await sendScore(p);
    setTimeout(() => toast(`Classement ${LEVEL_NAMES[g.level]} : ${rankTxt(r.rank)} (meilleur temps ${fmtMs(r.best)})`), 1200);
  } catch (e) {
    setTimeout(() => toast('Temps non envoyé : ' + (e as Error).message + (isOutage(e) ? ' Nouvel essai dès que possible.' : '')), 1200);
  }
}

// Classement. silent = rafraîchissement automatique : pas de « Chargement… »,
// et en cas d'erreur la liste affichée reste en place.
export async function loadBoard(tab: BoardTab | null, silent?: boolean) {
  if (!API_URL) return;
  const b0 = get().board;
  const changed = tab && tab !== b0.tab;
  const want = tab || b0.tab, seq = ++boardSeq;
  if (changed) silent = false;
  set({ board: { ...get().board, tab: want, ...(silent ? {} : { rows: null, message: 'Chargement…', sub: '' }) } });
  try {
    const player = get().player;
    const mine = (n: string) => player && n.toLowerCase() === player.name.toLowerCase() ? ' me' : '';
    const top = (k: number) => k <= 3 ? ' top' : '';
    const players = (n: number) => `${n} joueur${n > 1 ? 's' : ''}`;
    let rows: BoardRow[], sub: string;
    if (want === 'daily') {
      const r = await api<{ date: string; level: Level; entries: { name: string; status: string; timeMs: number; mistakes: number }[] }>('/daily');
      const won = r.entries.filter(e => e.status === 'won');
      set({ dailyInfo: { date: r.date, level: r.level } });
      sub = players(won.length);
      let k = 0;
      rows = r.entries.map(e => e.status === 'won'
        ? { cls: (top(++k) + mine(e.name)).trim(), rk: k, name: e.name, time: fmtMs(e.timeMs), extra: e.mistakes ? e.mistakes + ' err.' : '' }
        : { cls: 'lost' + mine(e.name), rk: '—', name: e.name, time: 'perdue' });
    } else {
      const r = await api<{ entries: { name: string; timeMs: number; games: number }[] }>('/leaderboard?level=' + want);
      sub = players(r.entries.length);
      rows = r.entries.map((e, i) => ({ cls: (top(i + 1) + mine(e.name)).trim(), rk: i + 1, name: e.name, time: fmtMs(e.timeMs), extra: e.games > 1 ? e.games + ' parties' : '1 partie' }));
    }
    if (want !== get().board.tab || seq !== boardSeq) return;   // onglet changé ou chargement plus récent entre-temps
    boardAt = Date.now();
    set({ board: {
      tab: want, sub,
      rows: rows.length ? rows : null,
      message: rows.length ? '' : want === 'daily' ? 'Personne n\'a encore terminé la grille du jour.' : 'Aucun temps pour ce niveau.'
    } });
  } catch (e) {
    if (want !== get().board.tab || seq !== boardSeq) return;
    const b = get().board;
    if (!silent || !b.rows) set({ board: { ...b, rows: null, message: (e as Error).message } });
  }
}

/** Où en est le joueur avec la grille du jour : join (pas de pseudo), loading, todo, playing (en cours ici),
 *  started (commencée, à reprendre), unsent (terminée, résultat à envoyer), won ou lost. msg : message d'attente ou d'erreur. */
export function dailyState(s: Pick<State, 'player' | 'me' | 'meErr' | 'G' | 'unsent'>) {
  const d = s.player && s.me && s.me.daily;
  const live = s.G && s.G.daily && !s.G.finished ? s.G : null;
  const out = (state: 'join' | 'loading' | 'todo' | 'playing' | 'started' | 'unsent' | 'won' | 'lost') =>
    ({ state, level: d ? d.level : live ? live.level : null, msg: s.meErr || 'Chargement…' });
  if (!s.player) return out('join');
  if (live && (!s.me || live.daily!.date === s.me.date)) return out('playing');   // en mémoire : jouable même sans réseau
  if (!d) return out('loading');
  if (d.status === 'started' && s.unsent === s.me!.date) return out('unsent');
  return out(d.status === 'none' ? 'todo' : d.status);
}

/* ---------- clavier (web) ---------- */
export function moveSel(dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight') {
  const { sel, generating } = get();
  if (generating) return;
  if (sel < 0) { select(40); return; }
  let r = ROWOF(sel), c = COLOF(sel);
  if (dir === 'ArrowUp') r = (r + 8) % 9;
  if (dir === 'ArrowDown') r = (r + 1) % 9;
  if (dir === 'ArrowLeft') c = (c + 8) % 9;
  if (dir === 'ArrowRight') c = (c + 1) % 9;
  select(r * 9 + c);
}
export function toggleTheme(currentDark: boolean) { setTheme(currentDark ? 'light' : 'dark'); }
export function escape() { set({ sel: -1, H: null }); }

/* ---------- options de debug (Réglages, web en développement) : routes de test de server/dev.js ---------- */
/** Prend le compte de test LE_GOATT (server/seed.sql) et ses records, à la place du compte de ce navigateur. */
export async function debugLogin() {
  try {
    const { best, ...player } = await api<Player & { best: State['best'] }>('/dev/login', { method: 'POST' });
    forgetAccount();
    secretSet(K_PLAYER, player);
    kvSet(K_BEST, best);
    set({ player, best });
    await refreshOnline();
    loadBoard(null, true);
    toast('Compte ' + player.name);
  } catch (e) { toast((e as Error).message); }
}
/** Change le résultat du joueur sur la grille du jour ; une grille du jour en cours est abandonnée. */
export async function debugDaily(status: 'none' | 'won' | 'lost') {
  try {
    await api('/dev/daily', { method: 'POST', token: token(), body: { status } });
    forgetDaily();
    await refreshOnline();
    loadBoard('daily', true);
  } catch (e) { toast((e as Error).message); }
}

// Développement web : accès au store depuis la console du navigateur (débogage).
if (__DEV__ && typeof window !== 'undefined') (window as unknown as { __ks: typeof useStore }).__ks = useStore;
