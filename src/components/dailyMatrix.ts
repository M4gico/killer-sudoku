// Chiffres 5 × 7 de la carte du jour. Chaque ligne se lit du bit 4 au bit 0.
const DIGITS = [
  [14, 17, 19, 21, 25, 17, 14], [4, 12, 4, 4, 4, 4, 14],
  [14, 17, 1, 2, 4, 8, 31], [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2], [31, 16, 16, 30, 1, 1, 30],
  [14, 16, 16, 30, 17, 17, 14], [31, 1, 2, 4, 8, 8, 8],
  [14, 17, 17, 14, 17, 17, 14], [14, 17, 17, 15, 1, 1, 14]
];

/** Deux tracés à bouts ronds pour les 195 points. Sans date, seule la trame est visible. */
export function dailyMatrix(date?: string | null) {
  const day = date?.slice(-2);
  let on = '', off = '';
  for (let y = -4; y <= 10; y++) {
    for (let x = -1; x <= 11; x++) {
      const dot = `M${(11 + x * 10.6).toFixed(1)} ${(55 + y * 10.6).toFixed(1)}h0.05`;
      const col = x % 6;
      const digit = day && DIGITS[Number(day[x < 6 ? 0 : 1])];
      if (digit && y >= 0 && y < 7 && col >= 0 && col < 5 && (digit[y] & (16 >> col))) on += dot;
      else off += dot;
    }
  }
  return { on, off };
}
