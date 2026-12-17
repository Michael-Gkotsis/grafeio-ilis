// The duties the unit above put on a soldier of this company (L4.5): words and counts only.
//
// Purpose: `isFromAbove` (a seatless duty with `x`), `aboveOn` (those of one day), `aboveText` (the line a screen shows),
//   `aboveCount` (distinct men and seats in a range).
// Does NOT: write anything, change the duty log or judge a rule (the rules already count these duties: L4.4).
// Owner layer: core/duty (pure).
// Why: one place for the words, so the Θέσεις card, the soldier card and the month calendar say the same thing.
// Covering test: test/levels-from-above.test.ts.
import { KIND_NAME } from '../model/duty';
import type { SeatlessDuty } from '../model/records';
import type { AppState } from '../model/state';
import type { ISODate } from '../lib/dates';

/** True for a duty that the unit above sent down (it has the id `x` of that office). */
export const isFromAbove = (e: SeatlessDuty): boolean => !!e.x;

/**
 * The seat key a paper reads for a duty of the log: 'dy' for the «Δ/Υ» of the higher office (`dy`, L4.6), so the cell says «ΔΥ»
 * like the company's own Δ/Υ; else none (the code of the kind).
 * @see test/levels-company-papers.test.ts
 */
export const logKey = (e: SeatlessDuty): string | undefined => (e.dy ? 'dy' : undefined);

/**
 * True when one of the duties came from an office further up than the office right above (L5.6 `u`: a brigade seat passed
 * down by the company): the screens then say «γραφεία πάνω από εσένα» and not the name of the office right above.
 */
export const fromFar = (list: readonly SeatlessDuty[]): boolean => list.some((e) => !!e.u);

/** The duties from above on one day (the order of the log). */
export const aboveOn = (s: AppState, d: ISODate): SeatlessDuty[] => (s.dutyLog?.[d] ?? []).filter(isFromAbove);

/** The line of one duty from above: its label, then the hours when it has some; without a label «Υπηρεσία · Μονάδα». */
export function aboveText(e: SeatlessDuty): string {
  const label = e.l || KIND_NAME[e.kind] + ' · Μονάδα';
  return e.h ? label + ' · ' + e.h : label;
}

/** Distinct men and seats (entries) from above on the days `from`…`to`, both included. */
export function aboveCount(s: AppState, from: ISODate, to: ISODate): { men: number; seats: number } {
  const list = Object.keys(s.dutyLog ?? {})
    .filter((d) => d >= from && d <= to)
    .flatMap((d) => aboveOn(s, d));
  return { men: new Set(list.map((e) => e.pid)).size, seats: list.length };
}
