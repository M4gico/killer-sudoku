import { Platform, type TextStyle } from 'react-native';

// Familles locales dérivées de Cascadia Mono et d'Inter (voir assets/fonts/README.md).
// « Sudok Chiffres » : les dix chiffres de Sudok Mono, de 100 à 900, pour la grille.
export const fonts = { mono: 'Sudok Mono', body: 'Sudok Sans', digits: 'Sudok Chiffres' };

const families = [
  {
    fontFamily: fonts.mono,
    fontDefinitions: [
      { path: require('../../assets/fonts/SudokMono-Regular.ttf'), weight: 400, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokMono-Medium.ttf'), weight: 500, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokMono-SemiBold.ttf'), weight: 600, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokMono-Bold.ttf'), weight: 700, style: 'normal' as const }
    ]
  },
  {
    fontFamily: fonts.body,
    fontDefinitions: [
      { path: require('../../assets/fonts/SudokSans-Regular.ttf'), weight: 400, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokSans-Medium.ttf'), weight: 500, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokSans-SemiBold.ttf'), weight: 600, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokSans-Bold.ttf'), weight: 700, style: 'normal' as const }
    ]
  },
  {
    fontFamily: fonts.digits,
    fontDefinitions: [
      { path: require('../../assets/fonts/SudokChiffres-100.ttf'), weight: 100, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-200.ttf'), weight: 200, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-300.ttf'), weight: 300, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-400.ttf'), weight: 400, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-500.ttf'), weight: 500, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-600.ttf'), weight: 600, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-700.ttf'), weight: 700, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-800.ttf'), weight: 800, style: 'normal' as const },
      { path: require('../../assets/fonts/SudokChiffres-900.ttf'), weight: 900, style: 'normal' as const }
    ]
  }
];

// Avant Android 10, expo-font ne charge qu'une graisse par famille à l'exécution.
export const separateFaces = Platform.OS === 'android' && Platform.Version < 29;
const alias = (family: string, weight: number) => weight === 400 ? family : family + '-' + weight;
export const fontAssets = separateFaces
  ? Object.fromEntries(families.flatMap(f => f.fontDefinitions.map(d => [alias(f.fontFamily, d.weight), d.path])))
  : families;

export function fontFace(fontFamily: string, fontWeight: TextStyle['fontWeight']): Pick<TextStyle, 'fontFamily' | 'fontWeight'> {
  if (!separateFaces) return { fontFamily, fontWeight };
  const weight = fontWeight === 'bold' ? 700 : Number(fontWeight) || 400;
  return { fontFamily: alias(fontFamily, weight), fontWeight: 'normal' };
}
