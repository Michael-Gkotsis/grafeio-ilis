// The colour step of an end: how close it is inside its days of warning.
//
// Purpose: `endStep` (0..5) and `daysLeftOf`.
// Does NOT: know any kind or draw anything.
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: PE.1 (Michael 15/12, Q14): ONE colour family; the strength says how close the end is. Step 1 is the first day of
//   the warning, step 5 the last day (and every end that is already late).
// Covering test: test/pe1-ends.test.ts.
import { dayOrd, type ISODate } from '../lib/dates';
import type { EndRow } from './types';

/** Days from `today` to `day` (negative: past). */
export const daysLeftOf = (day: ISODate, today: ISODate): number => dayOrd(day) - dayOrd(today);

/**
 * 0 when the end is farther than the warning, else 1 (first day) … 5 (last day), evenly in between. A warning of 0 days
 * is step 5 on the day itself; an end that is past is step 5.
 * @param daysLeft - days to the end (0 = today)
 * @param warnDays - days of warning of the item
 */
export function endStep(daysLeft: number, warnDays: number): EndRow['step'] {
  if (daysLeft <= 0) return 5;
  if (daysLeft > warnDays) return 0;
  if (warnDays <= 1) return 1;
  return (1 + Math.round((4 * (warnDays - daysLeft)) / warnDays)) as EndRow['step'];
}
