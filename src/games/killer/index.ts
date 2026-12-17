import type { GameDefinition } from '../types';
import { generatePuzzle } from './generator';
import { buildHint, type HintStep } from './hints';
import { LEVEL_NAMES, LEVELS, type KillerPuzzle, type Level } from './types';

export const killer: GameDefinition<Level, KillerPuzzle, HintStep> = {
  id: 'killer',
  name: 'Killer Sudoku',
  levels: LEVELS,
  levelNames: LEVEL_NAMES,
  generate: generatePuzzle,
  hint: (p, values) => buildHint({ cages: p.cages, values, solution: p.solution })
};
