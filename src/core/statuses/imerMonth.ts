// The whole-month range of the «Ημερολόγιο κωλυομένων» (P-150, Michael 10/12).
// Purpose: `monthRange` (1st to last day of the month of a day) and `monthShift` (the first day of the month k months away).
// Does NOT: read the settings or the state, or choose the days with training (`imerDays` does).
// Owner layer: core/statuses (pure; no fs, no Electron, no React).
// Why: the screen and the Excel use ONE range; a month has at most 31 days, below the 62 of `imerDays`.
// Covering test: test/prp150-imer-month.test.ts.
import { addDays, type ISODate } from '../lib/dates';

const pad = (n: number): string => String(n).padStart(2, '0');

/** First day of the month of `d` shifted by `k` months (negative = back). Year changes follow. */
export function monthShift(d: ISODate, k: number): ISODate {
  const idx = +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1) + k;
  return Math.floor(idx / 12) + '-' + pad((idx % 12) + 1) + '-01';
}

/** The 1st and the last day of the month of `d` («2026-12-15» gives 2026-12-01 to 2026-12-31). */
export function monthRange(d: ISODate): { from: ISODate; to: ISODate } {
  const from = monthShift(d, 0);
  return { from, to: addDays(monthShift(d, 1), -1) };
}
