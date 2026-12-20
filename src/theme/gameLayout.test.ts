import { describe, expect, jest, test } from '@jest/globals';

import { gameLayout } from './useTheme';

jest.mock('@/state/store', () => ({}));

describe('Dimensions du plateau en portrait', () => {
  test.each([
    [320, 568, 20, 0],
    [360, 640, 24, 24],
    [390, 844, 47, 34],
    [412, 915, 28, 16],
    [768, 1024, 24, 20]
  ])('%i × %i conserve la grille et les outils visibles', (w, h, top, bottom) => {
    const layout = gameLayout(w, h, { top, bottom });
    expect(layout.top).toBeGreaterThanOrEqual(top);
    expect(layout.bottom).toBeGreaterThanOrEqual(bottom);
    expect(layout.bw).toBe(layout.colW - 16);
    expect(layout.padGap).toBeGreaterThanOrEqual(12);
    expect(layout.padGap).toBeLessThanOrEqual(24);
    const boardEnd = layout.top + 64 + 8 + layout.bw;
    expect(boardEnd + layout.sheetH).toBeLessThanOrEqual(h);
    expect(boardEnd + layout.padGap + layout.keyH + 10 + layout.toolH + layout.bottom).toBeLessThanOrEqual(h);
    for (const space of [0, 20, 40]) {
      const l = gameLayout(w, h, { top, bottom }, space);
      expect([l.headGap, l.padGap, l.toolGap]).toEqual([space, space, space]);
      expect(l.top + 64 + space + l.bw + space + l.keyH + space + l.toolH + l.bottom).toBeLessThanOrEqual(h);
    }
  });
});
