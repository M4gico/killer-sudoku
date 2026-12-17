import { expect, test } from '@jest/globals';
import hints from '../__fixtures__/legacy-hints.json';
import puzzles from '../__fixtures__/legacy-puzzles.json';
import { buildHint } from '../hints';
import type { Cage } from '../types';

type Puzzle = { cages: Cage[]; solution: number[] };
const P = puzzles as Record<string, Puzzle>;
const cases = (hints as { key: string; values: number[]; steps: unknown[] }[]).map((h, n) => [`${h.key} #${n}`, h] as const);

test.each(cases)('indice identique à l\'ancien moteur : %s', (_name, h) => {
  const p = P[h.key];
  expect(JSON.parse(JSON.stringify(buildHint({ cages: p.cages, values: h.values, solution: p.solution })))).toEqual(h.steps);
});
