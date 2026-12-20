import { describe, expect, test } from '@jest/globals';

import { UNITS } from '@/games/sudoku/grid';
import { completion } from './completion';

const solution = Array.from({ length: 81 }, (_, i) => (i % 9 + Math.floor(i / 9) * 3 + Math.floor(i / 27)) % 9 + 1);
const filled = (...cells: number[]) => solution.map((v, i) => cells.includes(i) ? v : 0);

describe('Animations des zones terminées', () => {
  test('onde à partir du coup, y compris dans une cage coudée', () => {
    const cage = [3, 12, 13];
    const pulses = completion(filled(...cage), solution, 3, cage);
    expect(pulses.size).toBe(3);
    expect(pulses.get(3)).toEqual({ block: false, delay: 0 });
    expect(pulses.get(13)!.delay).toBeGreaterThan(pulses.get(12)!.delay);
  });

  test('une ligne et une colonne partagent le même point de départ', () => {
    const pulses = completion(filled(...UNITS[0], ...UNITS[1]), solution, 0, [0, 9]);
    expect(pulses.size).toBe(17);
    expect(pulses.get(8)).toEqual(pulses.get(72));
    expect(pulses.has(10)).toBe(false);
  });

  test('le bloc prime sur la ligne et la cage aux intersections', () => {
    const pulses = completion(filled(...UNITS[12], ...UNITS[14]), solution, 39, [39, 40]);
    expect(pulses.size).toBe(15);
    expect(pulses.get(36)?.block).toBe(false);
    expect(pulses.get(40)).toEqual({ block: true, delay: 0 });
    expect(pulses.get(39)?.block).toBe(true);
    expect(pulses.get(30)!.delay).toBeGreaterThan(pulses.get(39)!.delay);
  });

  test('aucun effet pour une zone incomplète ou une somme juste avec des chiffres inversés', () => {
    const values = filled(0, 1, 2);
    expect(completion(values, solution, 0, [0, 9]).size).toBe(0);
    [values[1], values[2]] = [values[2], values[1]];
    expect(completion(values, solution, 0, [0, 1, 2]).size).toBe(0);
  });
});
