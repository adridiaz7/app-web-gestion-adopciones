/** The option an arrow key moves to in a combobox list, stopping at both ends; with nothing shown, none (-1). */
export function stepActive(active: number, step: number, count: number): number {
  if (count === 0) return -1;
  return Math.max(0, Math.min(count - 1, active + step));
}
