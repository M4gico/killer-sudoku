import { beforeEach, expect, jest, test } from '@jest/globals';
import { router } from 'expo-router';

import { api } from '@/online/api';
import { endToBoard } from './nav';
import { useStore, type EndInfo } from './store';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), dismissTo: jest.fn() } }));
jest.mock('@/storage/kv', () => {
  const kvGet = (_k: string, def: unknown) => def;
  return { kvGet, kvSet: () => {}, secretGet: kvGet, secretSet: () => {} };
});
jest.mock('@/online/api', () => ({ ...jest.requireActual<object>('@/online/api'), api: jest.fn() }));

const board = (tab: 'daily' | 'easy') => useStore.setState({ board: { ...useStore.getState().board, tab }, modal: 'end' });
const end = (o: Partial<EndInfo>) => useStore.setState({ end: { kind: 'won', level: 'hard', daily: false, ...o } as EndInfo });

beforeEach(() => { jest.mocked(api).mockReset().mockImplementation(async () => ({ date: '2026-12-22', level: 'hard', entries: [] }) as never); });

test('« Voir le classement » ouvre le niveau de la partie finie', () => {
  board('daily'); end({ level: 'hard' });
  endToBoard();
  expect(useStore.getState().board.tab).toBe('hard');
  expect(api).toHaveBeenCalledWith('/leaderboard?level=hard');
  expect(useStore.getState().modal).toBeNull();
  expect(router.dismissTo).toHaveBeenCalledWith('/classement');
});

test('« Voir le classement » ouvre le jour après la grille du jour, pas son niveau', () => {
  board('easy'); end({ daily: true });
  endToBoard();
  expect(useStore.getState().board.tab).toBe('daily');
  expect(api).toHaveBeenCalledWith('/daily');
});
