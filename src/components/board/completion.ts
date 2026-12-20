import { boxOf, colOf, rowOf, UNITS } from '@/games/sudoku/grid';

export interface Pulse { block: boolean; delay: number }

/** Une onde part du coup joué. Le bloc pulse du centre vers les coins et prime aux intersections. */
export function completion(values: number[], solution: number[], cell: number, cage: number[]) {
  const pulses = new Map<number, Pulse>();
  const correct = (i: number) => values[i] === solution[i];
  const row = rowOf(cell), col = colOf(cell);
  for (const unit of [UNITS[3 * row], UNITS[3 * col + 1], cage]) {
    if (!unit.every(correct)) continue;
    for (const i of unit) {
      const distance = Math.abs(rowOf(i) - row) + Math.abs(colOf(i) - col);
      pulses.set(i, { block: false, delay: distance * 32 });
    }
  }
  const block = UNITS[3 * boxOf(cell) + 2];
  if (block.every(correct)) {
    for (const i of block) {
      const ring = Math.abs(rowOf(i) % 3 - 1) + Math.abs(colOf(i) % 3 - 1);
      pulses.set(i, { block: true, delay: ring * 60 });
    }
  }
  return pulses;
}
