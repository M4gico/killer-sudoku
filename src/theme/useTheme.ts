import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { useStore } from '@/state/store';
import { makeTheme, type Theme } from './tokens';

/** Thème courant : réglage du joueur (Auto / Clair / Sombre, Netro / Classique) + thème du système. */
export function useResolvedTheme(): Theme {
  const theme = useStore(s => s.opts.theme);
  const style = useStore(s => s.opts.style);
  const sys = useColorScheme();
  const dark = theme === 'dark' || (theme === 'auto' && sys === 'dark');
  return makeTheme(style === 'classique' ? 'classique' : 'netro', dark ? 'dark' : 'light');
}

export const ThemeContext = createContext<Theme>(makeTheme('netro', 'light'));
export const useTheme = () => useContext(ThemeContext);

/** Mise en page selon la largeur de l'écran (mêmes seuils que le site : 600, 920, 1100 px). */
export interface Layout { w: number; h: number; cols: 1 | 2 | 3; bw: number; phone: boolean }
export function computeLayout(w: number, h: number, opts: { solo: boolean; tuto: boolean }): Layout {
  const phone = w <= 600;
  if (w >= 1100) {
    if (opts.solo || opts.tuto) return { w, h, cols: 2, bw: 560, phone };
    return { w, h, cols: 3, bw: Math.max(120, Math.min(560, w - 690)), phone };
  }
  const base = Math.max(120, Math.min(w * 0.94, 560, w - 20));
  if (w >= 921) return { w, h, cols: 2, bw: base, phone };
  return { w, h, cols: 1, bw: opts.tuto ? Math.min(base, h * 0.5) : base, phone };
}
