import { describe, expect, test } from '@jest/globals';

import { dailyEndsAt, fmtCountdown, nextDailyAt, parisOffset } from './daily';

const utc = (s: string) => Date.parse(s + 'Z');

describe('nextDailyAt (minuit à Paris)', () => {
  test('hiver : minuit Paris = 23:00 UTC', () => {
    expect(nextDailyAt(utc('2026-12-18T10:00:00'))).toBe(utc('2026-12-18T23:00:00'));
    expect(nextDailyAt(utc('2026-12-18T23:30:00'))).toBe(utc('2026-12-19T23:00:00'));
  });
  test('été : minuit Paris = 22:00 UTC', () => {
    expect(nextDailyAt(utc('2026-07-14T21:59:59'))).toBe(utc('2026-07-14T22:00:00'));
    expect(nextDailyAt(utc('2026-07-14T22:00:00'))).toBe(utc('2026-07-15T22:00:00'));
  });
  test('veille des changements d\'heure (29 mars et 25 octobre 2026)', () => {
    expect(nextDailyAt(utc('2026-03-28T12:00:00'))).toBe(utc('2026-03-28T23:00:00'));
    expect(nextDailyAt(utc('2026-03-29T12:00:00'))).toBe(utc('2026-03-29T22:00:00'));
    expect(nextDailyAt(utc('2026-10-24T12:00:00'))).toBe(utc('2026-10-24T22:00:00'));
    expect(nextDailyAt(utc('2026-10-25T12:00:00'))).toBe(utc('2026-10-25T23:00:00'));
  });
  test('même date que le serveur (Intl, Europe/Paris) sur toute une année', () => {
    const day = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
    for (let t = utc('2026-01-01T00:17:00'); t < utc('2027-01-01T00:00:00'); t += 3 * 3600000 + 7 * 60000) {
      const n = nextDailyAt(t);
      expect(day(n)).not.toBe(day(t));
      expect(day(n - 1000)).toBe(day(t));
      expect(parisOffset(t)).toBeGreaterThan(0);
    }
  });
});

test('dailyEndsAt : minuit à Paris à la fin du jour donné, hiver, été et changements d\'heure', () => {
  expect(dailyEndsAt('2026-12-22')).toBe(utc('2026-12-22T23:00:00'));
  expect(dailyEndsAt('2026-07-14')).toBe(utc('2026-07-14T22:00:00'));
  expect(dailyEndsAt('2026-03-29')).toBe(utc('2026-03-29T22:00:00'));
  expect(dailyEndsAt('2026-10-25')).toBe(utc('2026-10-25T23:00:00'));
});

test('fmtCountdown', () => {
  expect(fmtCountdown(0)).toBe('00:00:00');
  expect(fmtCountdown(3723000)).toBe('01:02:03');
  expect(fmtCountdown(3722001)).toBe('01:02:03');
});
