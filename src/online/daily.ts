// Heure de la prochaine grille du jour. Le serveur change de grille à minuit, heure de Paris (TZ du Worker).
// Calcul à la main (règle européenne de l'heure d'été) plutôt qu'avec Intl et un fuseau, pour ne pas dépendre
// de la prise en charge des fuseaux par Hermes.

const H = 3600000, DAY = 24 * H;

/** Dernier dimanche du mois (0 = janvier), à 01:00 UTC : moment des changements d'heure en Europe. */
function lastSunday1hUtc(year: number, month: number) {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return Date.UTC(year, month, last.getUTCDate() - last.getUTCDay(), 1);
}

/** Décalage de l'heure de Paris sur UTC à l'instant t (ms) : +2 h l'été, +1 h l'hiver. */
export function parisOffset(t: number) {
  const y = new Date(t).getUTCFullYear();
  return t >= lastSunday1hUtc(y, 2) && t < lastSunday1hUtc(y, 9) ? 2 * H : H;
}

/** Instant (ms UTC) du prochain minuit à Paris, strictement après `now`. */
export function nextDailyAt(now: number) {
  const local = now + parisOffset(now);
  const midnightLocal = Math.floor(local / DAY) * DAY + DAY;
  // minuit n'est jamais dans un changement d'heure (ils ont lieu à 2 h / 3 h) : un seul décalage convient
  const summer = midnightLocal - 2 * H;
  return parisOffset(summer) === 2 * H ? summer : midnightLocal - H;
}

/** Instant (ms UTC) où la grille du jour `date` (AAAA-MM-JJ) laisse la place à la suivante : minuit à Paris. */
export const dailyEndsAt = (date: string) => nextDailyAt(Date.parse(date + 'T12:00:00Z'));   // midi UTC : même jour à Paris

/** Durée en « HH:MM:SS ». */
export function fmtCountdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}
