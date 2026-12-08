// The rooms the dialog «Συμπλήρωση μόνο από θαλάμους» shows (PR 1.4, M-09).
// Purpose: `roomNumbers` = the rooms of the settings (1…n) plus every other room a soldier of the pool is really in.
// Does NOT: count people or hold state.
// Owner layer: renderer/features/fill-rooms. Why: the old list was a range 1…max(room), so ONE soldier with room 2000000000
//   (a number typed or imported by mistake) made the dialog build two billion rows and froze or closed the window.
// Covering test: test/fill-rooms-safe.test.ts.

/**
 * @param n the number of rooms in the settings (a bad value counts as 0)
 * @param used the rooms soldiers are in now
 * @returns ascending room numbers with no doubles; a room far above `n` is one row, never a range
 */
export function roomNumbers(n: number, used: Iterable<number>): number[] {
  const first = Number.isInteger(n) && n > 0 ? Math.min(n, 999) : 0;
  const rooms = new Set<number>(Array.from({ length: first }, (_, i) => i + 1));
  for (const r of used) if (Number.isInteger(r) && r > 0) rooms.add(r);
  return [...rooms].sort((a, b) => a - b);
}
