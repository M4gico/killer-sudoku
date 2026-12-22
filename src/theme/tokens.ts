// Couleurs, formes et traits de Netro en clair et sombre.
import { Platform } from 'react-native';

import { fonts } from './fonts';

export type Mode = 'light' | 'dark';

export interface Palette {
  bg: string; panel: string; ink: string; muted: string; accent: string; accentInk: string;
  cellbg: string; sel: string; peer: string; cage: string; same: string; err: string; errBg: string;
  line: string; thin: string; cagec: string; given: string; user: string; btn: string; btnH: string;
  hint: string; hintStrong: string; ok: string; okBg: string;
  /** texte secondaire plus lisible (sur fond gris), touches d'outils, marques éteintes */
  muted2: string; tool: string; off: string;
  /** carte inversée (grille du jour) : fond, texte, texte secondaire */
  inv: string; invInk: string; invMuted: string;
  /** niveaux des fenêtres (couture et bouton principal) ; le niveau danger prend `accent` */
  info: string; infoInk: string; warn: string; warnInk: string;
  /** bouton principal : encre pleine */
  primary: string; primaryInk: string;
  cageColors: [string, string, string, string, string];
  /** trame de points (Netro) : couleur du point, ou null */
  tex: string;
}

const netroLight: Palette = {
  ok: '#1f9d6a', okBg: '#c9efdc',
  cageColors: ['#fdf1d6', '#dff2e6', '#e3ecfd', '#f8e1eb', '#ece4fa'],
  bg: '#eeeeeb', panel: '#fafaf8', ink: '#121212', muted: '#74746d', accent: '#d71921', accentInk: '#ffffff',
  cellbg: '#ffffff', sel: '#121212', peer: '#f3f3f0', cage: '#ededea', same: '#dadad5', err: '#d71921', errBg: '#fbdad8',
  line: '#121212', thin: '#dcdcd7', cagec: '#121212', given: '#121212', user: '#55554f', btn: '#efefec', btnH: '#e4e4e0',
  hint: '#fbe4e4', hintStrong: '#f4b4b6', muted2: '#6b6b64', tool: '#e2e2dd', off: '#c4c4bf',
  info: '#1f55e0', infoInk: '#ffffff', warn: '#f5b700', warnInk: '#121212',
  inv: '#121212', invInk: '#fafaf8', invMuted: '#b9b9b4', primary: '#121212', primaryInk: '#fafaf8', tex: 'rgba(0,0,0,0.12)'
};
const netroDark: Palette = {
  ok: '#4fd39a', okBg: '#1d4434',
  cageColors: ['#332d1e', '#1f3127', '#1f2a3f', '#36222b', '#2b2440'],
  bg: '#0c0c0d', panel: '#161617', ink: '#f1f1f1', muted: '#8e8e89', accent: '#ee2a2f', accentInk: '#ffffff',
  cellbg: '#131314', sel: '#f1f1f1', peer: '#1b1b1c', cage: '#1a1a1b', same: '#333336', err: '#ff4a4a', errBg: '#3d1614',
  line: '#ececec', thin: '#2d2d2e', cagec: '#ececec', given: '#ffffff', user: '#b9b9b4', btn: '#1e1e1f', btnH: '#28282a',
  hint: '#361b1d', hintStrong: '#6a2428', muted2: '#a3a39d', tool: '#28282a', off: '#48484a',
  info: '#3568f5', infoInk: '#ffffff', warn: '#ffc61a', warnInk: '#121212',
  inv: '#f1f1f1', invInk: '#161617', invMuted: '#55554f', primary: '#f1f1f1', primaryInk: '#161617', tex: 'rgba(255,255,255,0.10)'
};

export interface Shape { card: number; board: number; btn: number; pill: number; modal: number; tool: number; pad: number; icon: number }
const netroShape: Shape = { card: 22, board: 0, btn: 14, pill: 999, modal: 22, tool: 14, pad: 14, icon: 14 };

/** Épaisseurs des traits de la grille, en pixels d'écran (voir strokesFor pour le passage au viewBox 900×900). */
export interface Strokes { thin: number; thick: number; cage: number; cageDash: [number, number] }
const netroStrokes: Strokes = { thin: 1, thick: 3, cage: 1.6, cageDash: [0, 3.3] };
/** Traits convertis en unités du viewBox 900×900 pour une grille affichée sur `px` pixels. */
export function strokesFor(t: Theme, px: number): Strokes {
  const k = 900 / px, s = t.stroke;
  return { thin: s.thin * k, thick: s.thick * k, cage: s.cage * k, cageDash: [s.cageDash[0] * k, s.cageDash[1] * k] };
}

export interface Theme { mode: Mode; c: Palette; r: Shape; stroke: Strokes; f: typeof fonts }

export function makeTheme(mode: Mode): Theme {
  return { mode, c: mode === 'dark' ? netroDark : netroLight, r: netroShape, stroke: netroStrokes, f: fonts };
}

/** Ombre des cartes (--shadow) : liseré + flou léger. */
export function cardShadow(t: Theme) {
  const dark = t.mode === 'dark';
  return Platform.OS === 'web'
    ? { boxShadow: dark ? '0 0 0 1px rgba(255,255,255,.07), 0 8px 22px rgba(0,0,0,.4)' : '0 0 0 1px rgba(0,0,0,.06), 0 6px 18px rgba(0,0,0,.05)' }
    : { borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)' };
}

/** Liseré fin sans flou (boutons ronds, touches du pavé, rangées d'onglets). */
export function hairline(t: Theme) {
  const c = t.mode === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
  return Platform.OS === 'web' ? { boxShadow: `0 0 0 1px ${c}` } : { borderWidth: 1, borderColor: c };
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
