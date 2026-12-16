// The days of a table of «Αναλύσεις» that sits on a paper: always counted from the DAY OF THE PAPER.
//
// Purpose: `AnaPer` (five relative periods), `PER_WORDS` (their Greek words), `rangeFor(per, day)` (the days of a period on a
//   paper day) and `perOf(range, today)` (the period that is nearest to the days a page showed).
// Does NOT: run a question or know a table.
// Owner layer: core/analytics (pure). Why: a paper is made again every day (and an old one is made again for its own day), so
//   «01/12 – 15/12» would be wrong tomorrow; «ο μήνας ως τη μέρα του εντύπου» is always right.
// @decision Michael 15/12 (levels plan, row L25.8): the days of the table in a form follow the day of the paper.
// Covering test: test/analytics-paper.test.ts.
import { addDays, weekday, type ISODate } from '../lib/dates';
import type { DayRange } from './types';

/** The periods: the day of the paper, its week (from Monday), its month, the last 30 days, its year (all up to the paper day). */
export const PER_IDS = ['day', 'week', 'month', 'days30', 'year'] as const;
export type AnaPer = (typeof PER_IDS)[number];
/** The words of each period, as the dialog and the form page say them. */
export const PER_WORDS: Record<AnaPer, string> = {
  day: 'Η μέρα του εντύπου',
  week: 'Η εβδομάδα ως τη μέρα του εντύπου',
  month: 'Ο μήνας ως τη μέρα του εντύπου',
  days30: 'Οι τελευταίες 30 μέρες',
  year: 'Φέτος ως τη μέρα του εντύπου',
};
/** True for a stored value that is one of the periods. */
export const isPer = (x: unknown): x is AnaPer => (PER_IDS as readonly unknown[]).includes(x);

/** The days of period `per` for a paper of day `day`; the last day is always `day`. */
export function rangeFor(per: AnaPer, day: ISODate): DayRange {
  if (per === 'day') return { from: day, to: day };
  // Monday is the first day of the week (Sunday counts as the 7th)
  if (per === 'week') return { from: addDays(day, -((weekday(day) + 6) % 7)), to: day };
  if (per === 'month') return { from: (day.slice(0, 8) + '01') as ISODate, to: day };
  if (per === 'days30') return { from: addDays(day, -29), to: day };
  return { from: (day.slice(0, 5) + '01-01') as ISODate, to: day };
}
const length = (r: DayRange): number => {
  let n = 1;
  for (let d = r.from; d < r.to && n < 4000; d = addDays(d, 1)) n++;
  return n;
};
/**
 * The period that is nearest to `range` seen on `today`: the same days when there is one, else the one with the nearest
 * number of days (a tie goes to the shorter, first in `PER_IDS`).
 */
export function perOf(range: DayRange, today: ISODate): AnaPer {
  const same = PER_IDS.find((p) => {
    const r = rangeFor(p, today);
    return r.from === range.from && r.to === range.to;
  });
  if (same) return same;
  const want = length(range);
  return [...PER_IDS].sort(
    (a, b) => Math.abs(length(rangeFor(a, today)) - want) - Math.abs(length(rangeFor(b, today)) - want),
  )[0];
}
