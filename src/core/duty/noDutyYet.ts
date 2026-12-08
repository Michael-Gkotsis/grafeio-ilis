// «Χωρίς υπηρεσία ακόμα»: how many seats of a fill went to men who had no duty before it (PR 2.4, P-261, P-037).
//
// Purpose: `noDutyYet` (the definition), `freshSeats` (N of M seats of a fill), `freshLine` (the sentence of the result).
// Does NOT: change who is chosen (core/duty/fairness.ts) or read the rule: the screen links «Κανόνες» itself.
// Owner layer: core/duty (no fs, no Electron, no React).
// Why: when 170 recruits have 0 duties and the old men 2-5, every fill gives the recruits nearly every seat; the result
//   says it, so the sergeant sees why and where the rule «Οι νέοι στη δύναμη ξεκινούν από τον μέσο όρο» is.
// Covering test: test/pr24-no-duty-until.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { statOf } from './dutyStats';

/**
 * True when the man had NO duty in the app before the fill: no seat on any day (past or future) in the calendar or the
 * log, no baseline («Υπηρεσίες που έκανε ήδη»), no duties written by hand for a month. A cadre seat is not a soldier's.
 * @param before the state before the fill
 */
export const noDutyYet = (before: AppState, pid: number): boolean => {
  const st = statOf(before, pid);
  return st.total === 0 && st.log.length === 0;
};

/**
 * Seats a fill gave to men with no duty yet.
 * @param before the state before the fill
 * @param after the state after it
 * @param dates the days that were filled
 * @returns `n` seats to men with no duty yet (see {@link noDutyYet}) of `m` seats that got a person (soldiers only)
 */
export function freshSeats(before: AppState, after: AppState, dates: readonly ISODate[]): { n: number; m: number } {
  const memo = new Map<number, boolean>();
  const fresh = (pid: number) => {
    const known = memo.get(pid);
    if (known !== undefined) return known;
    const v = noDutyYet(before, pid);
    memo.set(pid, v);
    return v;
  };
  let n = 0;
  let m = 0;
  for (const d of dates) {
    const b = before.guards[d] || {};
    const a = after.guards[d] || {};
    for (const k in a)
      if (a[k] > 0 && a[k] !== b[k]) {
        m++;
        if (fresh(a[k])) n++;
      }
  }
  return { n, m };
}

/** «N από M θέσεις πήγαν σε άτομα χωρίς υπηρεσία ακόμα», or `''` when no seat went to such a man. */
export const freshLine = (r: { n: number; m: number }): string =>
  r.n
    ? `${r.n} από ${r.m} ${r.m === 1 ? 'θέση' : 'θέσεις'} ${r.n === 1 ? 'πήγε' : 'πήγαν'} σε άτομα χωρίς υπηρεσία ακόμα`
    : '';
