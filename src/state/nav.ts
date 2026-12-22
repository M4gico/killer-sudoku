// Passage d'un écran à l'autre. Le store ne connaît pas la navigation : il dit si une partie est prête, ici on l'affiche.
import { router, type Href } from 'expo-router';

import type { Level } from '@/games/killer/types';
import { closeModal, loadBoard, newGame, resumeParked, startDaily, useStore } from './store';

export const goGame = () => router.navigate('/partie');
// Les types de routes générés par Expo n'ont pas « / » quand l'accueil est dans un groupe d'onglets.
const HOME = '/' as string as Href;
export const goHome = () => router.dismissTo(HOME);

export async function playLevel(level?: Level, warned = false) { if (await newGame(level, warned)) goGame(); }
export async function playDaily() { if (await startDaily()) goGame(); }

/** Bouton « Reprendre » de l'accueil : la partie affichée, ou la partie libre mise de côté pendant la grille du jour. */
export function resumeGame(parked: boolean) { if (parked) resumeParked(); goGame(); }

/** Fermer l'écran de fin de partie : retour à l'accueil, ou au classement de la grille finie (jour ou niveau). */
export function leaveEnd() { closeModal(); goHome(); }
export function endToBoard() {
  const e = useStore.getState().end;
  if (e) loadBoard(e.daily ? 'daily' : e.level, true);
  closeModal();
  router.dismissTo('/classement');
}
