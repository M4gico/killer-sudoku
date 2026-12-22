import { expect, jest, test } from '@jest/globals';

import { kvSet } from '@/storage/kv';
import { K_OPTS, setTheme, useStore } from './store';

jest.mock('@/storage/kv', () => ({
  kvGet: (key: string, fallback: unknown) => key === 'killer-sudoku-opts-v1'
    ? { style: 'classique', theme: 'dark', autoClean: false, colors: true, showErrors: true }
    : fallback,
  kvSet: jest.fn(),
  secretGet: () => null
}));

test('la migration retire seulement les anciens réglages (style, erreurs) et conserve les préférences de jeu', () => {
  const opts = { theme: 'dark', autoClean: false, colors: true, highlightSame: true };
  expect(useStore.getState().opts).toEqual(opts);
  expect(kvSet).not.toHaveBeenCalled();
  setTheme('auto');
  expect(kvSet).toHaveBeenCalledTimes(1);
  expect(kvSet).toHaveBeenCalledWith(K_OPTS, { ...opts, theme: 'auto' });
});
