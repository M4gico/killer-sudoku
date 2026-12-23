// Apparence de la grille. SEL_DEFAULT = valeurs retenues, seules utilisées en production ; le panneau « Apparence de la
// grille » permet d'en essayer d'autres en build debug (__DEV__).
import { colOf, rowOf } from '@/games/sudoku/grid';
import { mix, type Palette } from './tokens';

export type SelCurve = 'linear' | 'in' | 'out' | 'inout' | 'snap';
export type Weight = '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
export interface SelStyle {
  color: 'inverse' | 'red';
  /** transparence du fond, en % (0 = plein) */
  transparency: number;
  /** false : la sélection apparaît d'un coup */
  fade: boolean;
  curve: SelCurve;
  /** durée du fondu, en ms */
  ms: number;
  /** taille des chiffres de la grille, en % de la case */
  digit: number;
  /** graisse des chiffres de départ et de ceux du joueur, de 100 à 900 */
  given: number;
  user: number;
  /** espace entre en-tête, grille, touches, outils et notes, en px (réduit sur les petits écrans, voir gameLayout) */
  space: number;
}

export const SEL_DEFAULT: SelStyle = { color: 'inverse', transparency: 15, fade: false, curve: 'out', ms: 115, digit: 70, given: 400, user: 500, space: 22 };

export const SEL_CURVES: { key: SelCurve; label: string; pts: [number, number, number, number] }[] = [
  { key: 'linear', label: 'Linéaire', pts: [0, 0, 1, 1] },
  { key: 'in', label: 'Accélère', pts: [0.42, 0, 1, 1] },
  { key: 'out', label: 'Ralentit', pts: [0, 0, 0.58, 1] },
  { key: 'inout', label: 'Les deux', pts: [0.42, 0, 0.58, 1] },
  { key: 'snap', label: 'Vif', pts: [0.16, 1, 0.3, 1] }
];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export interface SelLook {
  fill: string; opacity: number;
  /** couleur obtenue une fois le fond transparent posé sur la case */
  flat: string;
  /** encre claire à utiliser sur la sélection, ou null si l'encre normale se lit mieux */
  ink: string | null;
  err: string;
}

/** Teintes de lecture du plateau, calculées une seule fois pour les 81 cases. */
export function boardHighlights(c: Palette, sel: number, selectedDigit: number, highlightSame: boolean) {
  const axis = mix(c.accent, c.cellbg, 0.06);
  const match = mix(c.accent, c.cellbg, 0.30);
  return (i: number, digit: number) => {
    if (sel < 0) return;
    if (i === sel) return c.cage; // Fond neutre sous le carré inversé.
    if (highlightSame && selectedDigit > 0 && digit === selectedDigit) return match;
    if (rowOf(i) === rowOf(sel) || colOf(i) === colOf(sel)) return axis;
  };
}

/** Couleurs de la sélection posée sur une case de couleur `base`. Sur une erreur, le rouge repasse en inversé pour rester visible. */
export function selectionLook(c: Palette, s: SelStyle, base: string, wrong: boolean): SelLook {
  const red = s.color === 'red' && !wrong;
  const fill = red ? c.accent : c.sel, light = red ? c.accentInk : c.cellbg;
  const opacity = 1 - s.transparency / 100;
  const flat = mix(fill, base, opacity);
  const ink = contrast(light, flat) >= 3 ? light : null;
  return { fill, opacity, flat, ink, err: contrast(c.err, flat) >= 2 ? c.err : ink ?? c.ink };
}
