import { describe, expect, test } from '@jest/globals';

import { contrast, SEL_DEFAULT, selectionLook } from './selection';
import { makeTheme } from './tokens';

describe.each(['light', 'dark'] as const)('Sélection en thème %s', mode => {
  const { c } = makeTheme(mode);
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
