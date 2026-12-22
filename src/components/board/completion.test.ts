import { describe, expect, test } from '@jest/globals';

import { UNITS } from '@/games/sudoku/grid';
import { completion, SEAM_MS, seamStrength, WAVE_MS, wavePaths, waveStroke } from './completion';

const solution = Array.from({ length: 81 }, (_, i) => (i % 9 + Math.floor(i / 9) * 3 + Math.floor(i / 27)) % 9 + 1);
const filled = (...cells: number[]) => solution.map((v, i) => cells.includes(i) ? v : 0);

describe('Animations des zones terminées', () => {
  test('une cage coudée seule déclenche uniquement Couture', () => {
    const cage = [3, 12, 13];
    const result = completion(filled(...cage), solution, 3, cage);
    expect(result.seam).toBe(true);
    expect(result.wave.size).toBe(0);
  });

  test('une ligne et une colonne partagent le même point de départ', () => {
    const { wave, seam } = completion(filled(...UNITS[0], ...UNITS[1]), solution, 0, [0, 9, 10]);
    expect(seam).toBe(false);
    expect(wave.size).toBe(17);
    expect(wave.has(8)).toBe(true);
    expect(wave.has(72)).toBe(true);
    expect(wave.has(10)).toBe(false);
  });

  test('ligne, bloc et cage se complètent ensemble sans doubler les points', () => {
    const { wave, seam } = completion(filled(...UNITS[12], ...UNITS[14]), solution, 39, [39, 40]);
    expect(seam).toBe(true);
    expect(wave).toEqual(new Set([...UNITS[12], ...UNITS[14]]));
    const bands = wavePaths(wave, 39);
    const paths = Array.from(bands.values(), band => band.d).join('');
    expect(paths.match(/M/g)).toHaveLength(15 * 7 * 7);
    expect(bands.size).toBeLessThanOrEqual(50);
  });

  test('le point de départ suit la case jouée, y compris au coin du bloc', () => {
    const paths = wavePaths(new Set(UNITS[2]), 0);
    const center = Array.from(paths.values()).find(band => band.distance === 0);
    expect(center?.d).toBe('M50.00 50.00h0.05');
    expect(waveStroke(120, 0, false).strokeOpacity).toBeGreaterThan(0);
    expect(waveStroke(120, 0.9, false).strokeOpacity).toBe(0);
    expect(waveStroke(540, 0.9, false).strokeOpacity).toBeGreaterThan(0);
    expect(waveStroke(WAVE_MS, 0.9, false).strokeOpacity).toBe(0);
  });

  test('Couture reproduit le pic à 60 % de la maquette et disparaît sans résidu', () => {
    expect(seamStrength(0)).toBe(0);
    expect(seamStrength(0.34 * SEAM_MS)).toBeCloseTo(0.84 * 60 / 55);
    expect(seamStrength(SEAM_MS)).toBe(0);
    expect(seamStrength(WAVE_MS)).toBe(0);
  });

  test('aucun effet pour une zone incomplète ou une somme juste avec des chiffres inversés', () => {
    const values = filled(0, 1, 2);
    const nothing = { wave: new Set(), seam: false };
    expect(completion(values, solution, 0, [0, 9])).toEqual(nothing);
    [values[1], values[2]] = [values[2], values[1]];
    expect(completion(values, solution, 0, [0, 1, 2])).toEqual(nothing);
  });
});
