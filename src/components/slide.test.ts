import { describe, expect, jest, test } from '@jest/globals';

import { jelly, LEAD, PAGE, pageOpacity, TRAIL } from './slide';

jest.mock('react-native-reanimated', () => ({}));

const samples = (f: (x: number) => number) => Array.from({ length: 1001 }, (_, i) => f(i / 1000));

describe('glissé des onglets', () => {
  test('part de 0, arrive à 1 et ne dépasse que du rebond demandé', () => {
    for (const over of [0.02, 0.04, 0.15]) {
      const v = samples(jelly(1.35, over));
      expect(v[0]).toBeCloseTo(0);
      expect(v[1000]).toBe(1);
      expect(v[999]).toBeCloseTo(1, 2);
      expect(Math.max(...v)).toBeCloseTo(1 + over, 3);
    }
  });

  test('la pastille s’étire en route : le bord arrière reste derrière le bord avant', () => {
    const at = (g: typeof LEAD, ms: number) => g.ease(Math.max(0, Math.min(1, (ms - g.wait) / g.ms)));
    let gap = 0;
    for (let ms = 0; ms < 280; ms += 10) {
      expect(at(LEAD, ms)).toBeGreaterThanOrEqual(at(TRAIL, ms));
      gap = Math.max(gap, at(LEAD, ms) - at(TRAIL, ms));
    }
    expect(gap).toBeGreaterThan(0.1);
  });

  test('pages : celle qui part a disparu avant que l’autre n’apparaisse', () => {
    for (const p of samples(PAGE.ease)) {
      const out = pageOpacity(-p), into = pageOpacity(1 - p);
      expect(Math.min(out, into)).toBeLessThan(1e-9);
      expect(p).toBeLessThan(1.003);   // pas de rebond visible
    }
    expect([pageOpacity(0), pageOpacity(1), pageOpacity(-1)]).toEqual([1, 0, 0]);
  });
});
