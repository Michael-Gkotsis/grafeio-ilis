// The rooms that go out on one day: the rule of «Κανόνες υπηρεσιών», or the choice «Άλλοι θάλαμοι αυτό το ΣΚ…».
//
// Purpose: `outRoomsDay` (the rooms of a day, the choice of that day first), `weekendOf` (the two days of a weekend).
// Does NOT: change the rule (`rules.outRooms`, Ρυθμίσεις › Θάλαμοι) or save anything (the command `setOutRooms` does).
// Owner layer: core/outs (pure; no fs, no Electron, no React).
// Why: PR 2.21 (P-098, P-233): the sergeant sets other rooms for ONE weekend; the screen and the check before the export
//   must read the same rooms. The choice is the optional field `DayPlan.rooms` of `state.dayPlan` (no new data).
// Covering test: test/pr221-rooms.test.ts.
import { addDays, parseD, type ISODate } from '../lib/dates';
import { outRoomsOn } from '../duty/dutyCheck';
import type { AppState } from '../model/state';

/**
 * The rooms that go out on `d`: the rooms chosen for that day, else the rule of its weekday. `null` = nothing limits the
 * rooms (no rule, or a rule with an empty list: the text «βγαίνουν οι » with no number is never made).
 */
export function outRoomsDay(
  s: Pick<AppState, 'rules'> & Partial<Pick<AppState, 'dayPlan'>>,
  d: ISODate,
): number[] | null {
  const own = s.dayPlan?.[d]?.rooms;
  if (own?.length) return own;
  const rule = outRoomsOn(s.rules, d);
  return rule?.length ? rule : null;
}

/** True when `d` has its own rooms (the choice of the weekend, not the rule). */
export const hasOwnRooms = (s: Partial<Pick<AppState, 'dayPlan'>>, d: ISODate): boolean =>
  !!s.dayPlan?.[d]?.rooms?.length;

/** The Saturday and the Sunday of the weekend that holds `d` (a Saturday or a Sunday); `null` for any other day. */
export function weekendOf(d: ISODate): [ISODate, ISODate] | null {
  const w = parseD(d).getDay();
  return w === 6 ? [d, addDays(d, 1)] : w === 0 ? [addDays(d, -1), d] : null;
}
