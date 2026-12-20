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
export interface GameLayout { colW: number; bw: number; headGap: number; padGap: number; toolGap: number; wide: boolean; keyH: number; toolH: number; top: number; bottom: number; sheetH: number }

/**
 * Écran de partie : barre du haut (64), grille, espace libre, pavé, outils. Tout tient dans la hauteur de l'écran :
 * quand la place manque, les touches se tassent d'abord, la grille ne rétrécit qu'ensuite.
 * space : même espace imposé entre toutes les sections ; null : espaces choisis selon la place.
 */
export function gameLayout(w: number, h: number, insets: { top: number; bottom: number }, space: number | null = null): GameLayout {
  const colW = Math.min(w, COL), wide = w >= WIDE;
  const tight = h < 740;
  const safeTop = Math.max(insets.top + 4, tight ? 8 : 24), bottom = Math.max(insets.bottom + 8, tight ? 12 : 24);
  const maxBoard = colW - 2 * GAME_INSET;
  const headGap = space ?? 8, toolGap = space ?? 10, minGap = space ?? 12;
  const room = h - safeTop - bottom - 64 - headGap - toolGap; // en-tête, marge de grille et espace entre touches et outils
  const toolH = room - maxBoard >= minGap + 92 + 62 ? 62 : 54;
  const keyH = Math.max(56, Math.min(92, room - maxBoard - toolH - minGap));
  const bw = Math.max(200, Math.min(maxBoard, room - keyH - toolH - minGap));
  const free = room - bw - keyH - toolH;
  const padGap = space ?? Math.max(12, Math.min(24, free));
  // Centrer le groupe sur les écrans hauts, sans éloigner les touches de la grille.
  const top = safeTop + Math.max(0, Math.floor((free - padGap) / 2));
  const sheetH = h - (top + 64 + headGap + bw + 8);
  return { colW, bw, headGap, padGap, toolGap, wide, keyH, toolH, top, bottom, sheetH };
}
