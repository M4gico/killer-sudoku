// Couleurs, formes et polices des deux styles (Netro par défaut, Classique), en clair et en sombre.
// Valeurs reprises telles quelles du CSS de l'ancien index.html ; le sens de chaque choix est dans DESIGN.md.
import { Platform } from 'react-native';

export type StyleName = 'netro' | 'classique';
export type Mode = 'light' | 'dark';

export interface Palette {
  bg: string; panel: string; ink: string; muted: string; accent: string; accentInk: string;
  cellbg: string; sel: string; peer: string; cage: string; same: string; err: string; errBg: string;
  line: string; thin: string; cagec: string; given: string; user: string; btn: string; btnH: string;
  hint: string; hintStrong: string; ok: string; okBg: string;
  cageColors: [string, string, string, string, string];
  /** trame de points (Netro) : couleur du point, ou null */
  tex: string | null;
}

const classiqueLight: Palette = {
  bg: '#f3f0e8', panel: '#ffffff', ink: '#1d2230', muted: '#6b7280', accent: '#2f5bd3', accentInk: '#ffffff',
  cellbg: '#ffffff', sel: '#bfd0fb', peer: '#eef1f7', cage: '#e4ebfb', same: '#d3defb', err: '#d23c3c', errBg: '#fde2e2',
  line: '#1d2230', thin: '#c4c9d3', cagec: '#4b5263', given: '#1d2230', user: '#2f5bd3', btn: '#f2f4f8', btnH: '#e6eaf2',
  hint: '#fff0b3', hintStrong: '#ffd149', ok: '#1f9d6a', okBg: '#c9efdc',
  cageColors: ['#fdf1d6', '#dff2e6', '#e3ecfd', '#f8e1eb', '#ece4fa'], tex: null
};
const classiqueDark: Palette = {
  bg: '#14161c', panel: '#1e2129', ink: '#e8eaf0', muted: '#9aa1b1', accent: '#6d8ff0', accentInk: '#0f1320',
  cellbg: '#1b1e25', sel: '#34477c', peer: '#23272f', cage: '#262d40', same: '#2d3a5f', err: '#ff7272', errBg: '#4a2228',
  line: '#c9cedb', thin: '#3a3f4b', cagec: '#a5acbd', given: '#eef0f5', user: '#8fabff', btn: '#262a33', btnH: '#2f3440',
  hint: '#3b3520', hintStrong: '#74601a', ok: '#4fd39a', okBg: '#1d4434',
  cageColors: ['#332d1e', '#1f3127', '#1f2a3f', '#36222b', '#2b2440'], tex: null
};
const netroLight: Palette = {
  ...classiqueLight,
  bg: '#eeeeeb', panel: '#fafaf8', ink: '#121212', muted: '#74746d', accent: '#d71921', accentInk: '#ffffff',
  cellbg: '#ffffff', sel: '#121212', peer: '#f3f3f0', cage: '#ededea', same: '#dadad5', err: '#d71921', errBg: '#fbdad8',
  line: '#121212', thin: '#dcdcd7', cagec: '#121212', given: '#121212', user: '#55554f', btn: '#efefec', btnH: '#e4e4e0',
  hint: '#fbe4e4', hintStrong: '#f4b4b6', tex: 'rgba(0,0,0,0.12)'
};
const netroDark: Palette = {
  ...classiqueDark,
  bg: '#0c0c0d', panel: '#161617', ink: '#f1f1f1', muted: '#8e8e89', accent: '#ee2a2f', accentInk: '#ffffff',
  cellbg: '#131314', sel: '#f1f1f1', peer: '#1b1b1c', cage: '#1a1a1b', same: '#333336', err: '#ff4a4a', errBg: '#3d1614',
  line: '#ececec', thin: '#2d2d2e', cagec: '#ececec', given: '#ffffff', user: '#b9b9b4', btn: '#1e1e1f', btnH: '#28282a',
  hint: '#361b1d', hintStrong: '#6a2428', tex: 'rgba(255,255,255,0.10)'
};

export interface Shape { card: number; board: number; btn: number; pill: number; modal: number; tool: number; pad: number; icon: number }
const classiqueShape: Shape = { card: 14, board: 6, btn: 10, pill: 999, modal: 18, tool: 10, pad: 10, icon: 8 };
const netroShape: Shape = { card: 22, board: 18, btn: 14, pill: 999, modal: 22, tool: 14, pad: 14, icon: 14 };

/** Épaisseurs des traits de la grille, en unités du viewBox 900×900. */
export interface Strokes { thin: number; thick: number; cage: number; cageDash: [number, number]; cageRound: boolean }
const classiqueStrokes: Strokes = { thin: 1.6, thick: 4, cage: 2, cageDash: [6, 4.5], cageRound: false };
const netroStrokes: Strokes = { thin: 1, thick: 3, cage: 2.6, cageDash: [0, 6.5], cageRound: true };

// Polices système, comme le site. Web : la même pile CSS que le site. Mobile : police système et chasse fixe du téléphone.
const webBody = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", sans-serif';
const webNetroBody = '"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
const webMono = '"Cascadia Mono", Consolas, ui-monospace, monospace';
const nativeMono = Platform.select({ ios: 'Menlo', default: 'monospace' });

export interface Fonts { body: string | undefined; mono: string | undefined; netro: boolean }

export interface Theme { style: StyleName; mode: Mode; c: Palette; r: Shape; stroke: Strokes; f: Fonts }

export function makeTheme(style: StyleName, mode: Mode): Theme {
  const netro = style === 'netro';
  const web = Platform.OS === 'web';
  const body = web ? (netro ? webNetroBody : webBody) : undefined;
  const mono = web ? webMono : nativeMono;
  return {
    style, mode,
    c: netro ? (mode === 'dark' ? netroDark : netroLight) : (mode === 'dark' ? classiqueDark : classiqueLight),
    r: netro ? netroShape : classiqueShape,
    stroke: netro ? netroStrokes : classiqueStrokes,
    // Classique : tout en police de texte ; Netro : chiffres, chrono, sommes et titres en chasse fixe.
    f: { body, mono: netro ? mono : body, netro }
  };
}

/** Ombre des cartes (--shadow) : liseré + flou léger. */
export function cardShadow(t: Theme) {
  const dark = t.mode === 'dark';
  if (t.f.netro) {
    return Platform.OS === 'web'
      ? { boxShadow: dark ? '0 0 0 1px rgba(255,255,255,.07), 0 8px 22px rgba(0,0,0,.4)' : '0 0 0 1px rgba(0,0,0,.06), 0 6px 18px rgba(0,0,0,.05)' }
      : { borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)' };
  }
  return Platform.OS === 'web'
    ? { boxShadow: dark ? '0 1px 2px rgba(0,0,0,.3), 0 6px 20px rgba(0,0,0,.25)' : '0 1px 2px rgba(20,25,40,.06), 0 6px 20px rgba(20,25,40,.07)' }
    : { boxShadow: dark ? '0 1px 2px rgba(0,0,0,0.3), 0 6px 20px rgba(0,0,0,0.25)' : '0 1px 2px rgba(20,25,40,0.06), 0 6px 20px rgba(20,25,40,0.07)' };
}

/** Mélange deux couleurs hexadécimales (équivalent de color-mix(in srgb, a p%, b)). */
export function mix(a: string, b: string, p: number): string {
  const h = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const A = h(a), B = h(b);
  return '#' + A.map((v, i) => Math.round(v * p + B[i] * (1 - p)).toString(16).padStart(2, '0')).join('');
}
/** Couleur hexadécimale avec transparence. */
export function alpha(hex: string, a: number): string {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}
