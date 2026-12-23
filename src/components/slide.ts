// Le glissé des onglets, « gelée » : seulement à l'horizontale, la hauteur ne change jamais.
// Réglages choisis dans les maquettes : pastille (barre-onglets.html) rebond 2 %, étirement 30 % ; pages (sections.html)
// déplacement 20 %, sections uniformes, trajet direct.
import { withDelay, withTiming } from 'react-native-reanimated';

/** Dépassement de la cible, en part du trajet. */
const BOUNCE = 0.02;
/** Retard du bord arrière de la pastille sur le bord avant : 0 = bloc rigide, 1 = le plus étiré. */
const STRETCH = 0.3;

/** Ressort amorti ramené à une durée. turns : oscillations ; over : dépassement (0,002 au moins, soit rien de visible). */
export function jelly(turns: number, over: number) {
  const w = 2 * Math.PI * turns, damp = -Math.log(Math.max(0.002, over)) * 2 * turns;
  return (x: number) => {
    'worklet';
    return x >= 1 ? 1 : 1 - Math.exp(-damp * x) * (Math.cos(w * x) + damp / w * Math.sin(w * x));
  };
}

export interface Glide { wait: number; ms: number; ease: (x: number) => number }
const pill = jelly(1.35, BOUNCE);
/** Les deux bords de la pastille : l'arrière suit l'avant avec un peu de retard, ce qui l'étire. */
export const LEAD: Glide = { wait: 0, ms: 760, ease: pill };
export const TRAIL: Glide = { wait: 80 * STRETCH, ms: 760 + 260 * STRETCH, ease: pill };

/** Distance parcourue par une page, en part de la largeur de l'écran. */
export const PAGE_SHIFT = 0.2;
/** Les pages bougent d'un bloc et se posent sans rebond. */
export const PAGE: Glide = { wait: 0, ms: 700, ease: jelly(0.75, 0) };
/**
 * Opacité d'une page. at : sa place (0 = affichée, 1 = partie à droite, -1 = partie à gauche). Sur un trajet si court les
 * deux pages se croisent : celle qui part a disparu à mi-chemin, quand l'autre commence à apparaître.
 */
export function pageOpacity(at: number) {
  'worklet';
  return Math.max(0, 1 - 2 * Math.abs(at));
}

/** Pastille : un trajet de plusieurs onglets prend un peu plus de temps. */
export const stretchTime = (from: number, to: number) => Math.abs(to - from) > 1 ? 1.2 : 1;
/** Part de la position actuelle : un appui en plein trajet ne fait donc pas de saut. */
export const glide = (to: number, g: Glide, k: number) => withDelay(g.wait * k, withTiming(to, { duration: g.ms * k, easing: g.ease }));
