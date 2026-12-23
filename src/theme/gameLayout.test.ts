import { describe, expect, jest, test } from '@jest/globals';

import { gameLayout, HEAD } from './useTheme';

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
    expect(layout.top).toBe(top + 4);   // juste sous la barre système, quelle que soit la place libre
    expect(layout.bottom).toBeGreaterThanOrEqual(bottom);
    expect(layout.bw).toBe(layout.colW - 16);
    expect(layout.notesH).toBeGreaterThanOrEqual(44);
    expect(layout.top + HEAD + layout.gap + layout.bw + layout.sheetH).toBeLessThanOrEqual(h);
    expect(h - layout.bottom - layout.noteOpenH).toBeGreaterThanOrEqual(layout.top + HEAD + layout.gap + layout.bw);   // jamais sur la grille
    for (const space of [0, 22, 40]) {
      const l = gameLayout(w, h, { top, bottom }, space);
      expect(l.gap).toBeLessThanOrEqual(space);
      expect(l.top + HEAD + l.bw + l.keyH + l.toolH + 4 * l.gap + l.notesH + l.bottom).toBeLessThanOrEqual(h);
    }
  });
  test.each([[390, 844, 47, 34], [412, 915, 28, 16], [413, 919, 48, 24]])('%i × %i : 22 px entre toutes les sections', (w, h, top, bottom) => {
    const l = gameLayout(w, h, { top, bottom });
    expect(l.gap).toBe(22);
    expect(h - l.bottom - l.noteOpenH).toBe(l.top + HEAD + l.bw + l.keyH + 3 * l.gap);   // notes dépliées : au niveau des outils
    expect(l.top + HEAD + l.bw + l.keyH + l.toolH + 4 * l.gap + l.notesH + l.bottom).toBeGreaterThan(h - 30);
  });
  test('grand écran : les notes sont dans le volet, rien en bas', () => {
    expect(gameLayout(1280, 800, { top: 0, bottom: 0 })).toMatchObject({ wide: true, notesH: 0, gap: 22 });
  });
});
