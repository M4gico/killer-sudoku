import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';

import { useStore } from '@/state/store';
import { dailyMatrix } from './dailyMatrix';
import { DailyCard } from './Online';

jest.mock('@/storage/kv', () => ({ kvGet: () => null, secretGet: () => null }));
jest.mock('@/state/nav', () => ({ playDaily: jest.fn() }));
jest.mock('react-native-reanimated', () => ({ createAnimatedComponent: (c: unknown) => c }));

const date = '2027-01-03';
beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse(date + 'T12:00:00Z') });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
afterEach(() => {
  jest.useRealTimers();
  Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
});

test.each(['won', 'lost', 'none', 'started', 'unsent', 'join'] as const)('Matrice sur l’accueil (%s)', async status => {
  useStore.setState({
    player: status === 'join' ? null : { name: 'Alice', token: 'a' },
    me: status === 'join' ? null : {
      name: 'Alice', date, daily: { status: status === 'unsent' ? 'started' : status, level: 'hard', timeMs: 292000 }
    },
    unsent: status === 'unsent' ? date : null,
    dailyInfo: { date, level: 'hard' }
  });
  const root = createRoot();
  await act(() => root.render(<DailyCard />));
  try {
    const text = root.container.queryAll(node => node.children.some(c => typeof c === 'string'))
      .flatMap(node => node.children).filter(c => typeof c === 'string');
    if (status === 'won' || status === 'lost') expect(text).toEqual(['Grille du jour', 'Terminée', '11:00:00']);
    else if (status === 'unsent') expect(text).toEqual(['Grille du jour', 'Terminée', 'Résultat en attente', '11:00:00', 'Envoyer']);
    else expect(text).toContain(status === 'started' ? 'Reprendre' : 'Jouer');
    const digits = dailyMatrix(date).on;
    expect(root.container.queryAll(node => node.props.d === digits)).toHaveLength(1);
  } finally {
    await act(() => root.unmount());
  }
});

test('La matrice distingue les 31 jours du mois et conserve sa trame pendant le chargement', () => {
  const days = new Set<string>();
  for (let day = 1; day <= 31; day++) {
    const { on, off } = dailyMatrix('2027-01-' + String(day).padStart(2, '0'));
    expect((on + off).match(/M/g)).toHaveLength(13 * 15);
    days.add(on);
  }
  expect(days.size).toBe(31);
  expect(dailyMatrix().on).toBe('');
});
