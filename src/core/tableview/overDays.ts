// What a day number is over many days: a sum or a mean.
//
// Purpose: `overDaysOf(col)` = the rule for a day column; `combineDays` = the number of several days.
// Does NOT: count a day (cells.ts).
// Owner layer: core/tableview (pure).
// Why: things that happen on a day (seats, duties, leaves that start, returns, moves) add up over days; a level
//   (strength, present, on leave) is the mean of the days and is never added. A number the app keeps only for today has
//   no value over several days.
// Covering test: test/tableview-time.test.ts (lists every day column).
import type { CellV, ColText } from './types';

export type OverDays = 'sum' | 'mean' | 'none';

/** The day columns that count what happens on a day (a man with two records of one day counts once). */
const SUMS = new Set([
  'duty.men',
  'duty.people',
  'duty.armed',
  'duty.empty',
  'duty.posts',
  'duty.filled',
  'duty.aposts',
  'duty.afilled',
  'duty.aempty',
  'cadre.duty',
  'look.out',
  'look.back',
  'look.disch',
  'flow.in',
  'flow.out',
  'req.all',
  'req.ok',
  'req.no',
  'req.pending',
  'out.outs',
  'out.out',
  'out.dn',
  'ret.dn',
  'ret.out',
  'ret.tonight',
  'ret.tomorrow',
  'w.moves.out',
  'w.moves.in',
  'ends.day',
]);
/** The families of each service: men on its seats, and its empty seats. */
const SUM_FAMILIES = ['duty.b:', 'duty.be:'];

/** The rule of one day column. */
export function overDaysOf(col: Pick<ColText, 'id' | 'now'>): OverDays {
  if (col.now) return 'none';
  return SUMS.has(col.id) || SUM_FAMILIES.some((p) => col.id.startsWith(p)) ? 'sum' : 'mean';
}

/**
 * The number of several days from the numbers of each. One day is that day's number; a day with no value is left out
 * (null when none has one); a mean is not rounded here.
 */
export function combineDays(values: CellV[], rule: OverDays): CellV {
  if (values.length === 1) return values[0];
  if (rule === 'none') return null;
  const n = values.filter((v): v is number => typeof v === 'number');
  if (!n.length) return null;
  const sum = n.reduce((a, b) => a + b, 0);
  return rule === 'sum' ? sum : sum / n.length;
}

/** A mean as the page shows it. */
export const roundMean = (v: CellV): CellV => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);
