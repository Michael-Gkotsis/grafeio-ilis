// The draft of «Άλλοι θάλαμοι αυτό το ΣΚ…»: the rooms picked for each day of the weekend.
// Purpose: `startRooms`, `toggleRoom`, `toDays` (the draft as the days of the command `setOutRooms`), `ruleLine`.
// Does NOT: run the command or draw (ui/OutRoomsDialog.tsx does).
// Owner layer: renderer/pages/outs. Why: PR 2.21 (P-098): the rooms of THIS weekend; the rule of «Κανόνες υπηρεσιών» is not changed.
// Covering test: test/pr221-rooms.test.ts.
import { dm, DOW_FULL, weekday, type ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { outRoomsDay } from '../../../../core/outs/dayRooms';
import { outRoomsOn } from '../../../../shared/rules';
import { roomsTxt } from './view';

/** The rooms picked per day (an empty list = «ισχύουν οι Κανόνες»). */
export type RoomsDraft = Record<ISODate, number[]>;

/** The draft at the start: the rooms each day has now (its own choice, else the rule). */
export const startRooms = (s: Pick<AppState, 'rules' | 'dayPlan'>, days: ISODate[]): RoomsDraft =>
  Object.fromEntries(days.map((d) => [d, outRoomsDay(s, d) || []]));

/** The draft with room `r` of day `d` put in or taken out. */
export function toggleRoom(draft: RoomsDraft, d: ISODate, r: number): RoomsDraft {
  const cur = draft[d] || [];
  const next = cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r].sort((a, b) => a - b);
  return { ...draft, [d]: next };
}

/**
 * The days for `setOutRooms`: a day whose picked rooms are the rule (or none) goes back to the rule (`null`), so a saved
 * choice never repeats the rule.
 */
export function toDays(s: Pick<AppState, 'rules'>, draft: RoomsDraft): { date: ISODate; rooms: number[] | null }[] {
  return Object.entries(draft).map(([date, rooms]) => {
    const rule = outRoomsOn(s.rules, date) || [];
    const same = rooms.join(',') === rule.join(',');
    return { date, rooms: rooms.length && !same ? rooms : null };
  });
}

/** «Σάββατο 19/12». */
export const dayTitle = (d: ISODate): string => DOW_FULL[weekday(d)] + ' ' + dm(d);

/** What the rule of «Κανόνες υπηρεσιών» says for a day: «θάλαμοι 1–4» or «κανένας περιορισμός». */
export function ruleLine(s: Pick<AppState, 'rules' | 'settings'>, d: ISODate): string {
  const rule = outRoomsOn(s.rules, d);
  return rule?.length ? 'θάλαμοι ' + roomsTxt(rule, s.settings) : 'κανένας περιορισμός';
}
