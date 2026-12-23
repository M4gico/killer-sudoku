import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useStore } from '@/state/store';
import { SEL_DEFAULT, type SelStyle } from './selection';
import { makeTheme, type Theme } from './tokens';

/** Thème courant : réglage du joueur (Auto / Clair / Sombre) + thème du système. */
export function useResolvedTheme(): Theme {
  const theme = useStore(s => s.opts.theme);
  const sys = useColorScheme();
  const dark = theme === 'dark' || (theme === 'auto' && sys === 'dark');
  return useMemo(() => makeTheme(dark ? 'dark' : 'light'), [dark]);
}

/** Apparence de la grille : valeurs retenues, modifiables seulement en build debug. */
export function useSelStyle(): SelStyle {
  const s = useStore(st => __DEV__ ? st.opts.selStyle : undefined);
  return useMemo(() => ({ ...SEL_DEFAULT, ...s }), [s]);
}

export const ThemeContext = createContext<Theme>(makeTheme('light'));
export const useTheme = () => useContext(ThemeContext);

/* ---------- mise en page (« zéro défilement ») ---------- */
/** Largeur maximale de la colonne de l'app : sur tablette et PC, mêmes écrans, colonne centrée. */
export const COL = 480;
/** Largeur du volet indice + notes de cage, à droite de la partie sur grand écran. */
export const SIDE = 320;
/** À partir de cette largeur, l'indice et les notes s'affichent dans le volet au lieu d'une feuille. */
export const WIDE = COL + SIDE + 120;

export const GAME_INSET = 8;
/** Hauteur de la barre du haut (retour, chrono, menu). */
export const HEAD = 64;
/** Partie visible du bloc-notes replié, hors zone système du bas : une ligne au moins, plusieurs quand il y a la place. */
const NOTES_MIN = 44, NOTES_MAX = 140;
/** Bloc-notes déplié : titre, une ligne de texte et deux rangées de touches. */
const NOTE_OPEN_MIN = 162;
const KEY_MIN = 52, KEY_MAX = 92, TOOL_MIN = 48, TOOL_MAX = 62, GAP_MIN = 6;
export interface GameLayout {
  colW: number; bw: number; gap: number; wide: boolean; keyH: number; toolH: number; notesH: number;
  /** début de la barre du haut, sous la barre système et la caméra */
  top: number;
  /** zone système du bas */
  bottom: number;
  sheetH: number;
  /** hauteur du bloc-notes déplié, hors zone système : il monte jusqu'aux outils (Annuler, Effacer…) */
  noteOpenH: number;
}

/**
 * Écran de partie : barre du haut juste sous la barre système, grille, pavé, outils, puis bloc-notes de cage collé en bas
 * (dans le volet de droite sur grand écran). Tout tient dans la hauteur ; la place en trop agrandit le bloc-notes.
 * space : espace entre les sections. Quand la hauteur manque, les touches se tassent d'abord, puis cet espace ;
 * la grille ne rétrécit qu'en dernier.
 */
export function gameLayout(w: number, h: number, insets: { top: number; bottom: number }, space: number = SEL_DEFAULT.space): GameLayout {
  const colW = Math.min(w, COL), wide = w >= WIDE;
  const tight = h < 740;
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.floor(v)));
  const top = Math.max(insets.top + 4, insets.top ? 0 : tight ? 8 : 24);
  const bottom = wide ? Math.max(insets.bottom + 8, tight ? 12 : 24) : Math.max(insets.bottom, 8);
  const maxBoard = colW - 2 * GAME_INSET, notesMin = wide ? 0 : NOTES_MIN, gaps = wide ? 3 : 4;
  const room = h - top - HEAD - bottom - notesMin;
  const gap = Math.min(space, Math.max(GAP_MIN, Math.floor((room - maxBoard - KEY_MIN - TOOL_MIN) / gaps)));
  const left = room - gaps * gap;
  const toolH = clamp((left - maxBoard) * TOOL_MAX / (TOOL_MAX + KEY_MAX), TOOL_MIN, TOOL_MAX);
  const keyH = clamp(left - maxBoard - toolH, KEY_MIN, KEY_MAX);
  const bw = Math.max(200, Math.min(maxBoard, left - keyH - toolH));
  const notesH = wide ? 0 : clamp(notesMin + left - bw - keyH - toolH, NOTES_MIN, NOTES_MAX);
  const sheetH = h - (top + HEAD + gap + bw + 8);
  const pads = h - bottom - (top + HEAD + gap + bw + gap);   // du pavé jusqu'en bas
  const noteOpenH = wide ? 0 : Math.min(pads, Math.max(pads - keyH - gap, NOTE_OPEN_MIN));   // jamais sur la grille
  return { colW, bw, gap, wide, keyH, toolH, notesH, top, bottom, sheetH, noteOpenH };
}
