import { boxOf, colOf, rowOf, UNITS } from '@/games/sudoku/grid';

export const SEAM_MS = 480;
export const WAVE_MS = 780;
const DENSITY = 7;

export function completion(values: number[], solution: number[], cell: number, cage: number[]) {
  const correct = (i: number) => values[i] === solution[i];
  const wave = new Set<number>();
  const units = [UNITS[3 * rowOf(cell)], UNITS[3 * colOf(cell) + 1], UNITS[3 * boxOf(cell) + 2]];
  for (const unit of units) {
    if (unit.every(correct)) for (const i of unit) wave.add(i);
  }
  return { wave, seam: cage.length > 0 && cage.every(correct) };
}

function smooth(value: number) {
  'worklet';
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

/** Couture : le curseur à 60 % dans la maquette multiplie le pic de référence (55 %). */
export function seamStrength(ms: number) {
  'worklet';
  const t = ms / SEAM_MS;
  return 0.84 * (60 / 55) * smooth((t - 0.055) / 0.285) * (1 - smooth((t - 0.34) / 0.60));
}

/** Un tracé par front d'onde et par niveau de contraste, au lieu d'une vue par point. */
export function wavePaths(wave: Set<number>, origin: number) {
  const row = rowOf(origin), col = colOf(origin);
  let far = 0;
  for (const i of wave) {
    far = Math.max(far, Math.hypot(Math.abs(colOf(i) - col) + 0.5, Math.abs(rowOf(i) - row) + 0.5));
  }
  // 24 intervalles sur 413 ms, soit environ une image à 60 Hz.
  const bands = new Map<number, { distance: number; dim: boolean; d: string }>();
  for (const i of wave) {
    for (let y = 0; y < DENSITY; y++) for (let x = 0; x < DENSITY; x++) {
      const u = (x + 0.5) / DENSITY - 0.5, v = (y + 0.5) / DENSITY - 0.5;
      const dx = colOf(i) - col + u, dy = rowOf(i) - row + v;
      const ring = Math.round(24 * Math.hypot(dx, dy) / far);
      const dim = Math.hypot(u, v) < 0.26;
      const key = 2 * ring + Number(dim);
      let band = bands.get(key);
      if (!band) {
        band = { distance: ring / 24, dim, d: '' };
        bands.set(key, band);
      }
      // Un segment très court avec des extrémités rondes forme un point.
      band.d += `M${((colOf(i) + 0.5 + u) * 100).toFixed(2)} ${((rowOf(i) + 0.5 + v) * 100).toFixed(2)}h0.05`;
    }
  }
  return bands;
}

export function waveStroke(ms: number, distance: number, dim: boolean) {
  'worklet';
  const t = ms / WAVE_MS, age = t - 0.045 - distance * 0.53;
  const pulse = smooth(age / 0.082) * (1 - smooth((age - 0.12) / 0.295));
  const trail = smooth(age / 0.12) * (1 - smooth((t - 0.68) / 0.31));
  return {
    strokeWidth: 6.8 * pulse + 3.6 * trail,
    strokeOpacity: Math.min(1, 0.32 * trail + 0.94 * pulse) * (dim ? 0.16 : 1)
  };
}
