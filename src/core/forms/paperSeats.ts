// The seats of a duty paper at the time it was printed, and how many differ now.
//
// Purpose: `seatsOfDays` takes a compact copy of the seats of the days a duty file covers; `seatsChangedCount` counts
//   the seats (day + key) that differ from the current duties, for «Το χαρτί της ΦΡΟΥΡΑΣ που τύπωσες 07:35 άλλαξε (2 θέσεις)».
// Does NOT: read the file, decide that the paper changed (main sets `changed`) or know the kind of the file.
// Owner layer: core (pure). Why: P-076 P-097: «Σήμερα» said the paper was old but not how much.
// Covering test: test/pr28-paper-seats.test.ts.
import type { ISODate } from '../lib/dates';
import type { Guards } from '../model/dutyRules';

/** day → seat key → person id; days with no seat are left out. Stored additively as `printedSeats` in forms.json. */
export type PrintedSeats = Record<string, Record<string, number>>;

/** A compact copy of the seats of `days` (ISODate list: one day, or the three days of a ΠΣΚ file). */
export function seatsOfDays(guards: Guards, days: ISODate[]): PrintedSeats {
  return Object.fromEntries(
    days.flatMap((d) => (guards[d] && Object.keys(guards[d]).length ? [[d, { ...guards[d] }]] : [])),
  );
}

/**
 * How many seats differ between the printed copy and the current duties: a seat filled, emptied or with another
 * person counts 1. Only the days of the printed copy are compared.
 * @param printed - `printedSeats` of the record; with none (an old record) the answer is `undefined`
 */
export function seatsChangedCount(printed: PrintedSeats | undefined, guards: Guards): number | undefined {
  if (!printed) return undefined;
  return Object.entries(printed).reduce((sum, [day, was]) => {
    const now = guards[day as ISODate] || {};
    const keys = new Set([...Object.keys(was), ...Object.keys(now)]);
    return sum + [...keys].filter((k) => was[k] !== now[k]).length;
  }, 0);
}
