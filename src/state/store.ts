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
import type { StyleName } from '@/theme/tokens';

/* ---------- clés de sauvegarde (identiques au site) ---------- */
export const K_SAVE = 'killer-sudoku-save-v1', K_BEST = 'killer-sudoku-best-v1', K_OPTS = 'killer-sudoku-opts-v1';
export const K_DAILY = 'killer-sudoku-daily-v1', K_PLAYER = 'killer-sudoku-player-v1', K_INTRO = 'killer-sudoku-intro-v1';

export type ThemeOpt = 'auto' | 'light' | 'dark';
export interface Opts { showErrors: boolean; highlightSame: boolean; autoClean: boolean; colors: boolean; theme: ThemeOpt; style?: StyleName }
export interface Player { name: string; token: string }
interface Me { name: string; date: string; daily: { level: Level; status: 'none' | 'started' | 'won' | 'lost'; timeMs?: number } | null }
export interface HintState { sig: string; steps: HintStep[]; step: number; level: 1 | 2 }
export interface ConfirmOpts { icon?: string; title?: string; text?: string | string[]; ok?: string; cancel?: string; danger?: boolean; focusCancel?: boolean }
export interface BoardRow { cls: string; rk: string | number; name: string; time: string; extra?: string }
export type BoardTab = 'daily' | Level;
export type ModalName = 'win' | 'lose' | 'settings' | 'name' | 'confirm';

interface History { v: number[]; n: number[]; h: number[]; cn?: { k: number; txt: string } }

export interface State {
  G: Game | null;
  sel: number;
  notesMode: boolean;
  paused: boolean;
  generating: boolean;
  genText: string;
  uiLevel: Level;             // niveau surligné en haut (celui de la grille affichée ou en cours de génération)
  H: HintState | null;
  opts: Opts;
  modal: ModalName | null;
  win: { time: string; best: string; bestLabel: string; hints: string; hintsLabel: string; text: string };
  lose: { text: string; time: string; progress: string; retry: boolean };
  confirm: ConfirmOpts | null;
  toast: { msg: string; n: number; show: boolean };
  flash: { cell: number; n: number };
  wonN: number;               // déclenche la vague de victoire
  tutoOpen: boolean;
  // en ligne
  player: Player | null;
  me: Me | null;
  meErr: string;
  inviteNeeded: boolean;
  nameStep: 'name' | 'intro';
  introTitle: string;
  nameErr: string;
  joining: boolean;
  deleting: boolean;
  board: { tab: BoardTab; rows: BoardRow[] | null; message: string; sub: string; live: 'on' | 'off'; tick: number };
}

const defaultOpts: Opts = { showErrors: false, highlightSame: true, autoClean: true, colors: false, theme: 'auto' };

// Première visite : rien n'est encore enregistré (lu avant que la partie ne soit sauvegardée).
const FIRST_VISIT = kvGet(K_INTRO, null) == null && kvGet(K_SAVE, null) == null && secretGet(K_PLAYER, null) == null;

export const useStore = create<State>()(() => ({
  G: null, sel: -1, notesMode: false, paused: false, generating: false, genText: '', uiLevel: 'easy',
  H: null,
  opts: { ...defaultOpts, ...kvGet<Partial<Opts>>(K_OPTS, {}) },
  modal: null,
  win: { time: '—', best: '—', bestLabel: 'Record', hints: '0', hintsLabel: 'Indices', text: '' },
  lose: { text: '', time: '—', progress: '—', retry: true },
  confirm: null,
  toast: { msg: '', n: 0, show: false },
  flash: { cell: -1, n: 0 },
  wonN: 0,
  tutoOpen: false,
  player: secretGet<Player | null>(K_PLAYER, null),
  me: null, meErr: '', inviteNeeded: false,
  nameStep: 'name', introTitle: 'Bienvenue !', nameErr: '', joining: false, deleting: false,
  board: { tab: 'daily', rows: null, message: 'Chargement…', sub: '', live: 'on', tick: 0 }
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
export const setOpt = (key: 'showErrors' | 'highlightSame' | 'autoClean' | 'colors', v: boolean) => setOpts({ [key]: v });
export const setTheme = (theme: ThemeOpt) => setOpts({ theme });
export const setStyle = (style: StyleName) => setOpts({ style });

/** Copie modifiable de la partie (les tableaux changent à chaque coup, la solution et les cages jamais). */
function draft(): Game {
  const G = get().G!;
  return { ...G, values: G.values.slice(), notes: G.notes.slice(), hinted: G.hinted.slice(), cageNotes: { ...G.cageNotes } };
}
/** La partie g est-elle toujours celle affichée ? (la solution identifie une partie) */
const isCurrent = (g: Game) => get().G?.solution === g.solution;

/* ---------- génération ---------- */
export function requestPuzzle(level: Level, o: { seed?: number; daily?: DailyInfo } = {}) {
  const id = ++reqId, t0 = Date.now();
  set({
    generating: true, uiLevel: level,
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
  history = [];
  set({ G, sel: -1, paused: false, H: null });
  save();
  if (!G.daily) openRankedGame(G);   // partie classique : le serveur l'ouvre pour qu'elle compte au classement
}

export function restore(): boolean {
  const s = kvGet<Game | null>(K_SAVE, null);
  if (isResumable(s)) {
    s.hinted = s.hinted || new Array(81).fill(0);
    s.cageNotes = s.cageNotes || {};
    s.daily = null;
    set({ G: s, uiLevel: s.level });
    return true;
  }
  if (s && (s as Game).level) set({ uiLevel: (s as Game).level });
  return false;
}

/** Au lancement : reprend la partie sauvegardée, sinon en génère une au dernier niveau joué. */
export function boot() {
  if (!restore()) {
    const s = kvGet<{ level?: Level } | null>(K_SAVE, null);
    requestPuzzle((s && s.level) || 'easy');
  }
}

/* ---------- actions de jeu ---------- */
export function canEdit() {
  const { G, paused, generating } = get();
  return !!G && !G.finished && !paused && !generating;
}

export function select(i: number) {
  const { paused, generating } = get();
  if (paused || generating) return;
  set({ sel: i });
}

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
      set({ flash: { cell: sel, n: get().flash.n + 1 } });
      if (G.mistakes >= MAX_MISTAKES) { afterChange(G); lose(); return; }
      toast(`Erreur ${G.mistakes}/${MAX_MISTAKES}`);
    } else {
      const cageOf = cageOfIn(G);
      place(G, cageOf, sel, d);
      dropNoteIfCageDone(G, cageOf(sel));
    }
  }
  afterChange(G);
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

export const hasUndo = () => history.length > 0;

function afterChange(G: Game) {
  const H = get().H;
  set({ G, H: H && H.sig !== G.values.join('') ? null : H });
  save();
  if (G.values.every((v, i) => v === G.solution[i])) win();
}

export function toggleNotes() { set({ notesMode: !get().notesMode }); }

export function togglePause() {
  const { G, generating, paused } = get();
  if (!G || G.finished || generating) return;
  if (G.daily) { toast('Le chrono de la grille du jour ne s\'arrête pas'); return; }
  set({ paused: !paused });
  save();
}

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
export function clearHint() { set({ H: null }); }

/* ---------- fin de partie ---------- */
function win() {
  const G = { ...get().G!, finished: true };
  set({ G, sel: -1, wonN: get().wonN + 1 });
  if (G.daily) { dailyWin(G); return; }
  const best = kvGet<Record<string, number>>(K_BEST, {});
  const record = !best[G.level] || G.elapsed < best[G.level];
  if (record && G.hints === 0) { best[G.level] = G.elapsed; kvSet(K_BEST, best); }
  save();
  const win = {
    time: fmtTime(G.elapsed), best: best[G.level] ? fmtTime(best[G.level]) : '—', bestLabel: 'Record',
    hints: String(G.hints), hintsLabel: 'Indices',
    text: `Grille ${LEVEL_NAMES[G.level]} résolue` +
      (record && G.hints === 0 ? ' — nouveau record !' : G.hints ? ' (les records ne comptent que sans indice).' : '.')
  };
  set({ win });
  setTimeout(() => showModal('win'), 900);
  if (G.hints === 0) submitScore(G);
}

function lose() {
  const G = { ...get().G!, finished: true, lost: true };
  set({ G, sel: -1, toast: { ...get().toast, show: false } });
  save();
  set({
    lose: {
      text: G.daily
        ? `${MAX_MISTAKES} erreurs : ta grille du jour (${LEVEL_NAMES[G.level]}) est terminée. Reviens demain !`
        : `${MAX_MISTAKES} erreurs sur cette grille ${LEVEL_NAMES[G.level]}. Tu peux la retenter ou en lancer une nouvelle.`,
      time: fmtTime(G.elapsed),
      progress: Math.round(100 * G.values.filter((v, i) => v && v === G.solution[i]).length / 81) + ' %',
      retry: !G.daily
    }
  });
  if (G.daily) sendDailyFinish(G).catch((e: Error) => toast('Résultat non envoyé : ' + e.message));
  setTimeout(() => showModal('lose'), 500);
}

// Recommencer la grille perdue (bouton « Recommencer la grille » de la fenêtre de défaite)
export function restart() {
  const { G: G0, generating } = get();
  if (!G0 || generating) return;
  if (G0.daily) { toast('La grille du jour ne se recommence pas'); return; }
  closeModal();
  const G: Game = {
    ...G0, values: G0.givens.slice(), notes: new Array(81).fill(0), hinted: new Array(81).fill(0),
    elapsed: 0, hints: 0, mistakes: 0, finished: false, lost: false
  };
  history = [];
  set({ G, H: null, paused: false });
  save();
}

export function hasProgress() {
  const G = get().G;
  return !!G && !G.finished && G.values.some((v, i) => v !== G.givens[i]);
}

export async function newGame(level?: Level) {
  const G = get().G;
  const next = level || (G ? G.level : 'easy');
  const go = level && G && level !== G.level ? 'Passer en ' + LEVEL_NAMES[level] : 'Nouvelle partie';
  if (G && G.daily && !G.finished) {
    if (!await askConfirm({
      icon: '⏱️', title: 'Quitter la grille du jour ?', ok: go,
      text: ['Le chrono continue de tourner pendant ton absence.', 'Tu pourras la reprendre avec le bouton « Grille du jour ».']
    })) return;
  } else if (hasProgress() && !await askConfirm({
    icon: '⚠️', title: 'Abandonner la partie ?', danger: true, ok: go,
    text: [`Ta grille ${LEVEL_NAMES[G!.level]} en cours sera perdue.`, `Une nouvelle grille ${LEVEL_NAMES[next]} va être générée.`]
  })) return;
  closeModal();
  closeTuto();
  requestPuzzle(next);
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
  try {
    const me = await api<Me>('/me', { token: token() });
    set({ me, meErr: '' });
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 401) { set({ player: null }); secretSet(K_PLAYER, null); }
    set({ me: null, meErr: err.message });
  }
  resendPendingDaily();
}

export async function joinOnline(rawName: string, invite: string) {
  const name = rawName.trim().replace(/\s+/g, ' ');
  set({ nameErr: '' });
  if (name.length < 2) { set({ nameErr: 'Au moins 2 caractères.' }); return; }
  set({ joining: true });
  try {
    const r = await api<Player>('/register', { method: 'POST', body: { name, invite: invite.trim() } });
    const player = { name: r.name, token: r.token };
    secretSet(K_PLAYER, player);
    set({ player });
    if (introPending) showIntroStep(r.name);   // première visite : la fenêtre propose ensuite le tutoriel
    else { closeModal(); toast('Bienvenue ' + r.name + ' !'); }
    // partie classique pas encore commencée : elle compte au classement dès maintenant
    const G = get().G;
    if (G && !G.daily && !G.ranked && !G.finished && !get().generating && !hasProgress()) {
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
    icon: '🗑️', title: 'Supprimer ton compte ?', danger: true, focusCancel: true, ok: 'Supprimer définitivement',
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
  set({ player: null, me: null, meErr: '' });
  secretSet(K_PLAYER, null);
  kvSet(K_DAILY, null);
  const G = get().G;
  if (G && G.daily) {
    // grille du jour en cours : elle n'est plus liée à aucun compte, on revient à la partie classique
    history = []; set({ sel: -1, H: null });
    if (!restore()) requestPuzzle(G.level);
  } else if (G && G.ranked) {
    const g = { ...G };
    delete g.ranked;   // la partie classique continue, hors classement
    set({ G: g });
    save();
  }
  loadBoard(null, true);
  toast('Compte supprimé');
}

export async function startDaily() {
  if (!get().player) { openNameModal(); return; }
  if (get().generating) return;
  const me = get().me;
  const resuming = me && me.daily && me.daily.status === 'started';
  const G0 = get().G;
  if (!resuming) {
    const lvl = me && me.daily && me.daily.level ? ' (' + LEVEL_NAMES[me.daily.level] + ')' : '';
    if (!await askConfirm({
      icon: '⏱️', title: 'Grille du jour' + lvl, ok: 'C\'est parti !',
      text: ['Un seul essai : le chrono démarre tout de suite et ne s\'arrête pas.', 'Pas de pause, pas d\'indice, 3 erreurs maximum.']
        .concat(hasProgress() ? ['Ta partie en cours sera abandonnée.'] : [])
    })) return;
  } else if (hasProgress() && !(G0 && G0.daily) && !await askConfirm({
    icon: '⏱️', title: 'Reprendre la grille du jour ?', ok: 'Reprendre',
    text: ['Ta partie en cours sera abandonnée.', 'Le chrono de la grille du jour tourne toujours.']
  })) return;
  if (get().generating) return;
  let r: { date: string; level: Level; seed: number; startedAt: number; now: number };
  try {
    r = await api('/daily/start', { method: 'POST', token: token() });
  } catch (e) {
    toast((e as Error).message);
    refreshOnline();
    return;
  }
  const offset = r.now - Date.now();
  const saved = kvGet<Game | null>(K_DAILY, null);
  closeModal();
  if (saved && saved.daily && saved.daily.date === r.date && Array.isArray(saved.solution) && !saved.finished) {
    // reprise : même grille, mêmes chiffres, le chrono serveur continue
    const G: Game = { ...saved, daily: { ...saved.daily, startedAt: r.startedAt, offset }, hinted: saved.hinted || new Array(81).fill(0), cageNotes: saved.cageNotes || {} };
    G.elapsed = dailyElapsed(G);
    history = [];
    set({ G, sel: -1, paused: false, H: null, uiLevel: G.level });
    save();
  } else {
    requestPuzzle(r.level, { seed: r.seed, daily: { date: r.date, startedAt: r.startedAt, offset, genMs: 0, sent: false } });
  }
  const m = get().me;
  if (m) set({ me: { ...m, daily: { ...(m.daily || { level: r.level }), status: 'started' } } });
}

// Envoie la fin de la grille du jour g (gagnée ou perdue). Renvoie la réponse du serveur.
async function sendDailyFinish(g: Game): Promise<{ timeMs: number; rank: number; total: number }> {
  const d = g.daily!;
  const markSent = () => {
    const s = { ...g, daily: { ...d, sent: true } };
    kvSet(K_DAILY, s);
    if (isCurrent(g)) set({ G: { ...get().G!, daily: { ...get().G!.daily!, sent: true } } });
  };
  try {
    const r = await api('/daily/finish', { method: 'POST', token: token(), body: {
      date: d.date, won: !g.lost, grid: g.lost ? undefined : g.values, genMs: d.genMs || 0, mistakes: g.mistakes || 0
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

// Fin de grille du jour non transmise (coupure réseau) : nouvel essai à la prochaine ouverture.
function resendPendingDaily() {
  const s = kvGet<Game | null>(K_DAILY, null);
  const G = get().G;
  if (!s || !s.daily || !s.finished || s.daily.sent || (G && G.daily && G.daily.date === s.daily.date && !G.finished)) return;
  sendDailyFinish(s).then(() => toast('Résultat de la grille du jour envoyé')).catch(() => {});
}

async function dailyWin(g: Game) {
  save();
  set({
    win: {
      time: fmtTime(g.elapsed), best: '…', bestLabel: 'Rang du jour', hints: String(g.mistakes || 0), hintsLabel: 'Erreurs',
      text: `Grille du jour (${LEVEL_NAMES[g.level]}) résolue ! Envoi du temps…`
    }
  });
  setTimeout(() => showModal('win'), 900);
  try {
    const r = await sendDailyFinish(g);
    set({ win: { ...get().win, time: fmtMs(r.timeMs), best: rankTxt(r.rank),
      text: `Grille du jour (${LEVEL_NAMES[g.level]}) résolue : ${rankTxt(r.rank)} sur ${r.total} pour l'instant.` } });
  } catch (e) {
    const err = e as ApiError;
    set({ win: { ...get().win, best: '—', text: 'Temps non envoyé : ' + err.message + (err.status === 0 ? ' Nouvel essai à la prochaine ouverture.' : '') } });
  }
}

// Nouvelle partie classique : le serveur l'ouvre et note l'heure de départ (g.ranked = numéro de partie).
// Sans réponse (hors ligne, quota atteint), la partie se joue normalement mais ne compte pas au classement.
async function openRankedGame(g: Game) {
  try {
    if (!API_URL || !get().player || g.daily) return;
    const r = await api<{ id: number }>('/game/start', { method: 'POST', token: token(), body: { level: g.level } });
    if (isCurrent(g)) { set({ G: { ...get().G!, ranked: r.id } }); save(); }
  } catch (e) {
    if ((e as ApiError).status === 429) toast((e as Error).message);
  }
}

// Partie classique gagnée sans indice : envoi du temps au classement du niveau.
async function submitScore(g: Game) {
  if (!API_URL || !get().player || g.daily) return;
  if (!g.ranked) { setTimeout(() => toast('Partie non classée (serveur injoignable au début de la partie)'), 1200); return; }
  try {
    const r = await api<{ best: number; rank: number }>('/game/finish', { method: 'POST', token: token(), body: { id: g.ranked, timeMs: g.elapsed * 1000, grid: g.values } });
    setTimeout(() => toast(`Classement ${LEVEL_NAMES[g.level]} : ${rankTxt(r.rank)} (meilleur temps ${fmtMs(r.best)})`), 1200);
    if (get().board.tab === g.level) loadBoard(null, true);
  } catch (e) {
    setTimeout(() => toast('Temps non envoyé : ' + (e as Error).message), 1200);
  }
}

// Classement. silent = rafraîchissement automatique : pas de « Chargement… »,
// et en cas d'erreur la liste affichée reste en place (seul le voyant passe au rouge).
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
    let rows: BoardRow[], sub: string;
    if (want === 'daily') {
      const r = await api<{ date: string; level: Level; entries: { name: string; status: string; timeMs: number; mistakes: number }[] }>('/daily');
      const [, m, d] = r.date.split('-');
      sub = `Meilleurs temps · grille du ${d}/${m} (${LEVEL_NAMES[r.level]})`;
      let k = 0;
      rows = r.entries.map(e => e.status === 'won'
        ? { cls: (top(++k) + mine(e.name)).trim(), rk: k, name: e.name, time: fmtMs(e.timeMs), extra: e.mistakes ? e.mistakes + ' err.' : '' }
        : { cls: 'lost' + mine(e.name), rk: '—', name: e.name, time: 'perdue' });
    } else {
      const r = await api<{ entries: { name: string; timeMs: number; games: number }[] }>('/leaderboard?level=' + want);
      sub = 'Meilleur temps par joueur, sans indice';
      rows = r.entries.map((e, i) => ({ cls: (top(i + 1) + mine(e.name)).trim(), rk: i + 1, name: e.name, time: fmtMs(e.timeMs), extra: e.games > 1 ? e.games + ' parties' : '1 partie' }));
    }
    if (want !== get().board.tab || seq !== boardSeq) return;   // onglet changé ou chargement plus récent entre-temps
    boardAt = Date.now();
    set({ board: {
      tab: want, sub, live: 'on', tick: get().board.tick + 1,
      rows: rows.length ? rows : null,
      message: rows.length ? '' : want === 'daily' ? 'Personne n\'a encore terminé la grille du jour.' : 'Aucun temps pour ce niveau.'
    } });
  } catch (e) {
    if (want !== get().board.tab || seq !== boardSeq) return;
    const b = get().board;
    set({ board: { ...b, live: 'off', ...(!silent || !b.rows ? { rows: null, message: (e as Error).message } : {}) } });
  }
}

/** Texte du bouton de la grille du jour. Mis en avant (cta) tant que le joueur peut jouer ou reprendre la grille. */
export function dailyButton(s: Pick<State, 'player' | 'me' | 'meErr' | 'G'>) {
  const d = s.player && s.me && s.me.daily;
  let kick = 'Grille du jour', title = 'Grille du jour', txt = s.meErr || 'Chargement…', cta = false, can = false;
  if (!s.player) {
    title = 'Jouer la grille du jour'; txt = 'Choisis d\'abord un pseudo pour participer'; cta = can = true;
  } else if (d) {
    kick = 'Grille du jour · ' + LEVEL_NAMES[d.level];
    if (s.G && s.G.daily && s.G.daily.date === s.me!.date && !s.G.finished) { title = 'En cours sur la grille'; txt = 'Bonne chance, le chrono tourne !'; }
    else if (d.status === 'none') { title = 'Jouer la grille du jour'; txt = 'Un seul essai · le chrono démarre au clic'; cta = can = true; }
    else if (d.status === 'started') { title = 'Reprendre la grille du jour'; txt = 'Le chrono tourne toujours !'; cta = can = true; }
    else if (d.status === 'won') { title = '✓ Réussie en ' + fmtMs(d.timeMs || 0); txt = 'Nouvelle grille demain'; }
    else { title = 'Perdue (3 erreurs)'; txt = 'Nouvelle grille demain'; }
  }
  return { kick, title, txt, cta, can };
}

/* ---------- clavier (web) ---------- */
export function moveSel(dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight') {
  const { sel, paused, generating } = get();
  if (paused || generating) return;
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

// Développement web : accès au store depuis la console du navigateur (débogage).
if (__DEV__ && typeof window !== 'undefined') (window as unknown as { __ks: typeof useStore }).__ks = useStore;
