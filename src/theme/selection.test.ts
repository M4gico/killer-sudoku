import { describe, expect, test } from '@jest/globals';

import { boardHighlights, contrast, SEL_DEFAULT, selectionLook } from './selection';
import { makeTheme, mix } from './tokens';

describe.each(['light', 'dark'] as const)('Sélection en thème %s', mode => {
  const { c } = makeTheme(mode);
  test('le carré actif reste inversé, les autres chiffres identiques sont à 30 %', () => {
    const highlight = boardHighlights(c, 42, 4, true);
    expect(selectionLook(c, SEL_DEFAULT, highlight(42, 4)!, false).fill).toBe(c.sel);
    expect(highlight(0, 4)).toBe(mix(c.accent, c.cellbg, 0.30));
    expect(boardHighlights(c, 42, 4, false)(0, 4)).toBeUndefined();
  });
  test('seules la ligne et la colonne reçoivent le rouge à 6 %, même sur une case vide', () => {
    const highlight = boardHighlights(c, 40, 0, true);
    const axis = mix(c.accent, c.cellbg, 0.06);
    for (let i = 0; i < 81; i++) {
      if (i === 40) continue;
      const onAxis = (i >= 36 && i <= 44) || i % 9 === 4;
      expect(highlight(i, 0)).toBe(onAxis ? axis : undefined);
    }
    expect(boardHighlights(c, -1, 0, true)(0, 0)).toBeUndefined();
  });
  test('les valeurs retenues : case inversée, 15 % de transparence, chiffre clair', () => {
    expect(selectionLook(c, SEL_DEFAULT, c.cellbg, false)).toMatchObject({ fill: c.sel, opacity: 0.85, ink: c.cellbg, err: c.err });
  });
  test('le chiffre reste lisible à toutes les transparences', () => {
    for (const color of ['inverse', 'red'] as const) for (let transparency = 0; transparency <= 90; transparency += 5) {
      const l = selectionLook(c, { ...SEL_DEFAULT, color, transparency }, c.cellbg, false);
      expect(contrast(l.ink ?? c.ink, l.flat)).toBeGreaterThanOrEqual(3);
    }
  });
  test('une erreur reste visible sur une sélection rouge', () => {
    const l = selectionLook(c, { ...SEL_DEFAULT, color: 'red' }, c.errBg, true);
    expect(l.fill).toBe(c.sel);
    expect(contrast(l.err, l.flat)).toBeGreaterThanOrEqual(2);
  });
});
