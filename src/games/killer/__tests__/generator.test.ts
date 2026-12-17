import { describe, expect, test } from '@jest/globals';
import legacy from '../__fixtures__/legacy-puzzles.json';
import { generatePuzzle } from '../generator';
import { solve } from '../solver';
import type { Level } from '../types';

type Fixture = { level: Level; solution: number[]; cages: { cells: number[]; sum: number }[]; givens: number[]; attempts: number };
const cases = Object.entries(legacy as Record<string, Fixture>);

describe('générateur porté = ancien générateur (même graine, même grille)', () => {
  test.each(cases)('%s', (key, ref) => {
    const seed = Number(key.split('-')[0]);
    const p = generatePuzzle(ref.level, seed);
    expect({ level: p.level, solution: p.solution, cages: p.cages, givens: p.givens, attempts: p.attempts }).toEqual(ref);
  });
});

describe('grilles valides', () => {
  test.each(cases)('%s : solution unique et cohérente', (_key, ref) => {
    const res = solve(ref.cages, ref.givens, 2, 1e6);
    expect(res.count).toBe(1);
    expect(res.sols[0]).toEqual(ref.solution);
    const covered = ref.cages.flatMap(c => c.cells).sort((a, b) => a - b);
    expect(covered).toEqual([...Array(81).keys()]);
  });
});

test('sans graine : grille valide', () => {
  const p = generatePuzzle('medium');
  expect(solve(p.cages, p.givens, 2, 1e6).count).toBe(1);
});
