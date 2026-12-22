import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import type { Game } from '@/games/killer/game';
import { api, ApiError } from '@/online/api';
import {
  abandon, answerConfirm, closeModal, dailyState, freeGame, input, joinOnline, K_DAILY, K_SAVE, K_SCORES, progressOf,
  refreshOnline, restart, resumeParked, startDaily, useStore
} from './store';

// Stockage en mémoire, serveur et générateur simulés : seules les règles du store sont testées.
jest.mock('@/storage/kv', () => {
  const mockKv = new Map<string, string>();
  const kvGet = (k: string, def: unknown) => { const v = mockKv.has(k) ? JSON.parse(mockKv.get(k)!) : null; return v ?? def; };
  const kvSet = (k: string, v: unknown) => { mockKv.set(k, JSON.stringify(v)); };
  return { kvGet, kvSet, secretGet: kvGet, secretSet: kvSet, mockKv };
});
const { mockKv } = jest.requireMock<{ mockKv: Map<string, string> }>('@/storage/kv');
jest.mock('@/online/api', () => ({ ...jest.requireActual<object>('@/online/api'), api: jest.fn() }));
jest.mock('@/games/killer/generator', () => ({
  generatePuzzle: (level: string) => ({ level, solution: mockSolution.slice(), cages: mockCages, givens: mockSolution.map((v, i) => (i < 2 ? 0 : v)), ms: 0, attempts: 1 })
}));
const mockSolution = Array.from({ length: 81 }, (_, i) => (i % 9 + Math.floor(i / 9) * 3 + Math.floor(i / 27)) % 9 + 1);
const mockCages = Array.from({ length: 27 }, (_, k) => ({ cells: [3 * k, 3 * k + 1, 3 * k + 2], sum: mockSolution.slice(3 * k, 3 * k + 3).reduce((a, b) => a + b) }));

const TODAY = '2026-12-22';
const DOWN = new ApiError('Serveur injoignable', 0);
type Reply = unknown | Error;
let replies: Record<string, Reply>;
const calls = (path: string) => jest.mocked(api).mock.calls.filter(c => c[0] === path);
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const kv = <T,>(k: string): T | null => (mockKv.has(k) ? JSON.parse(mockKv.get(k)!) : null);
const s = useStore.getState;

/** Partie à deux cases vides (0 et 1). */
const game = (o: Partial<Game> = {}): Game => ({
  level: 'hard', solution: mockSolution.slice(), cages: mockCages, givens: mockSolution.map((v, i) => (i < 2 ? 0 : v)),
  values: mockSolution.map((v, i) => (i < 2 ? 0 : v)), notes: new Array(81).fill(0), hinted: new Array(81).fill(0),
  elapsed: 300, hints: 0, mistakes: 0, finished: false, lost: false, cageNotes: {}, daily: null, ...o
});
const daily = (date = TODAY, o: Partial<Game> = {}) => game({ level: 'medium', daily: { date, startedAt: Date.now() - 300000, offset: 0, genMs: 0, sent: false }, ...o });
const me = (status: 'none' | 'started' | 'won' | 'lost', date = TODAY) => ({ name: 'Alice', date, daily: { level: 'medium' as const, status } });
/** Pose les deux derniers chiffres. */
const solve = () => { for (const i of [0, 1]) { useStore.setState({ sel: i }); input(mockSolution[i]); } };

beforeEach(() => {
  jest.useFakeTimers();
  mockKv.clear();
  replies = {};
  jest.mocked(api).mockReset().mockImplementation(async path => {
    const r = replies[path];
    if (r instanceof Error) throw r;
    if (r === undefined) throw DOWN;
    return r as never;
  });
  useStore.setState({ G: null, parked: null, sel: -1, notesMode: false, generating: false, modal: null, end: null, best: {}, unsent: null, player: { name: 'Alice', token: 'a' }, me: me('started'), meErr: '', H: null });
});

describe('Grille du jour', () => {
  test('reste jouable quand le réseau tombe', async () => {
    useStore.setState({ G: daily() });
    await refreshOnline();
    expect(s().me).not.toBeNull();
    expect(dailyState(s()).state).toBe('playing');
    useStore.setState({ me: null });
    expect(dailyState(s())).toMatchObject({ state: 'playing', level: 'medium' });
  });

  test('un résultat non envoyé est renvoyé, la grille n\'est jamais relancée', async () => {
    useStore.setState({ G: daily() });
    solve();
    await flush();
    expect(dailyState(s()).state).toBe('unsent');
    expect(await startDaily()).toBe(false);
    expect(calls('/daily/start')).toHaveLength(0);
    expect(kv<Game>(K_DAILY)!.finished).toBe(true);
    Object.assign(replies, { '/daily/finish': { timeMs: 300000, rank: 1, total: 1 }, '/me': me('won') });
    expect(await startDaily()).toBe(false);
    await flush();
    expect(calls('/daily/finish').at(-1)![1]!.body).toMatchObject({ date: TODAY, won: true, timeMs: 300000 });
    expect(kv<Game>(K_DAILY)!.daily!.sent).toBe(true);
    expect(dailyState(s()).state).toBe('won');
  });

  test('un seul envoi à la fois', async () => {
    replies['/me'] = me('started');
    let done = (_: unknown) => {};
    replies['/daily/finish'] = new Promise(r => { done = r; });
    useStore.setState({ G: daily() });
    solve();
    await refreshOnline();
    expect(calls('/daily/finish')).toHaveLength(1);
    done({ timeMs: 300000, rank: 1, total: 1 });
    await flush();
  });

  test('après minuit, celle de la veille n\'occupe plus la carte du jour', () => {
    useStore.setState({ G: daily('2026-12-21'), me: me('none') });
    expect(dailyState(s()).state).toBe('todo');
  });

  test('la partie libre est mise de côté puis reprise', async () => {
    const free = game({ elapsed: 302 });
    useStore.setState({ G: free, me: me('none') });
    replies['/daily/start'] = { date: TODAY, level: 'medium', seed: 1, startedAt: Date.now(), now: Date.now() };
    const started = startDaily();
    answerConfirm(true);
    expect(await started).toBe(true);
    jest.advanceTimersByTime(50);
    expect(s().G!.daily!.date).toBe(TODAY);
    expect(s().parked).toBe(free);
    expect(freeGame(s())).toBe(free);
    expect(kv<Game>(K_SAVE)!.elapsed).toBe(302);
    resumeParked();
    expect(s()).toMatchObject({ G: free, parked: null });
  });
});

describe('Partie libre', () => {
  test('les notes comptent comme une progression', async () => {
    expect(progressOf(game())).toBe(false);
    expect(progressOf(game({ cageNotes: { 0: '1+3' } }))).toBe(true);
    const notes = new Array(81).fill(0); notes[0] = 1;
    useStore.setState({ G: game({ notes }) });
    const done = abandon();
    expect(s().modal).toBe('confirm');
    closeModal();
    await done;
    expect(s().G).not.toBeNull();
  });

  test('une grille recommencée ne donne ni record ni classement', async () => {
    useStore.setState({ G: game({ finished: true, lost: true, ranked: 7 }) });
    await restart();
    solve();
    await flush();
    expect(s().G).toMatchObject({ finished: true, replayed: true });
    expect(s().end).toMatchObject({ kind: 'won', record: false });
    expect(s().best).toEqual({});
    expect(calls('/game/finish')).toHaveLength(0);
  });

  test('un temps classé non envoyé part au retour du réseau, une seule fois', async () => {
    useStore.setState({ G: game({ ranked: 7 }) });
    solve();
    await flush();
    expect(kv(K_SCORES)).toMatchObject([{ id: 7, level: 'hard', timeMs: 300000 }]);
    Object.assign(replies, { '/me': me('none'), '/game/finish': { best: 300000, rank: 2 } });
    await refreshOnline(); await flush();
    expect(kv(K_SCORES)).toEqual([]);
    await refreshOnline(); await flush();
    expect(calls('/game/finish')).toHaveLength(2);
  });

  test('un temps refusé pour de bon quitte la file', async () => {
    replies['/game/finish'] = new ApiError('Temps invalide.', 400);
    useStore.setState({ G: game({ ranked: 7 }) });
    solve();
    await flush();
    expect(kv(K_SCORES)).toEqual([]);
  });
});

describe('Compte', () => {
  test('un compte disparu emporte sa grille du jour et ses temps en attente', async () => {
    mockKv.set(K_SAVE, JSON.stringify(game({ ranked: 7 })));
    mockKv.set(K_DAILY, JSON.stringify(daily()));
    mockKv.set(K_SCORES, JSON.stringify([{ id: 1 }]));
    useStore.setState({ G: daily() });
    replies['/me'] = new ApiError('Joueur inconnu', 401);
    await refreshOnline();
    expect(s()).toMatchObject({ player: null, me: null });
    expect([kv(K_DAILY), kv(K_SCORES)]).toEqual([null, null]);
    expect(s().G!.daily).toBeNull();
    expect(s().G!.ranked).toBeUndefined();
  });

  test('l\'inscription renvoie le même jeton quand la première réponse s\'est perdue', async () => {
    useStore.setState({ player: null, me: null });
    replies[''] = { invite: true, token: 't1' };
    await joinOnline('Alice', 'code');
    replies[''] = { invite: true, token: 't2' };
    replies['/register'] = { name: 'Alice', token: 't1' };
    await joinOnline('Alice', 'code');
    expect(calls('/register').map(c => (c[1]!.body as { token: string }).token)).toEqual(['t1', 't1']);
    expect(s().player).toEqual({ name: 'Alice', token: 't1' });
  });
});
