export type Level = 'easy' | 'medium' | 'hard' | 'expert';
export const LEVELS: Level[] = ['easy', 'medium', 'hard', 'expert'];
export const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };

export interface Cage { cells: number[]; sum: number }

export interface KillerPuzzle {
  level: Level;
  solution: number[];
  cages: Cage[];
  givens: number[];
  /** Durée de génération (ms) et nombre d'essais : informatifs, varient selon l'appareil. */
  ms: number;
  attempts: number;
}
