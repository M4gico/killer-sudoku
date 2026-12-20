// Passage d'un écran à l'autre. Le store ne connaît pas la navigation : il dit si une partie est prête, ici on l'affiche.
import { router, type Href } from 'expo-router';

import type { Level } from '@/games/killer/types';
import { closeModal, newGame, startDaily } from './store';

export const goGame = () => router.navigate('/partie');
// Les types de routes générés par Expo n'ont pas « / » quand l'accueil est dans un groupe d'onglets.
const HOME = '/' as string as Href;
export const goHome = () => router.dismissTo(HOME);

export async function playLevel(level?: Level, warned = false) { if (await newGame(level, warned)) goGame(); }
export async function playDaily() { if (await startDaily()) goGame(); }

/** Fermer l'écran de fin de partie : retour à l'accueil, ou au classement. */
export function leaveEnd() { closeModal(); goHome(); }
export function endToBoard() { closeModal(); router.dismissTo('/classement'); }
