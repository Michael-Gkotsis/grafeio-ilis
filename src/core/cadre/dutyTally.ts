// Duty totals of a period, split by service, day, week or month, the same for soldiers and cadre.
//
// Purpose: `TallyPerson` (one person with every duty), `tallyRows` (his numbers in a period), `bucketOf`, `bucketsOf`.
// Does NOT: read the state (dutyTallyPeople.ts does), choose the period (tallyPeriod.ts), draw or write anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: the screen, the Excel and the print must show the same numbers, so one function adds them.
// Covering test: test/duty-totals.test.ts.
import { addDays, weekday, type ISODate } from '../lib/dates';

/** What the middle columns are: one per service, per day, per week (Monday to Sunday) or per month. */
export type Split = 's' | 'd' | 'w' | 'm';

/** One service column. `short` is the heading, `name` the full name. */
export interface TallyCol {
  id: string;
  short: string;
  name: string;
}

/** The duties of one person on one day. */
export interface TallyDay {
  d: ISODate;
  /** one entry per duty: the service columns it counts in */
  ids: string[][];
  /** the codes of the day, as the monthly check writes them */
  codes: string[];
  /** how many duties the day counts («Μετρά για 1») */
  n: number;
  /** how many it adds to «ΣΚ / αργίες» (0 on a weekday) */
  hol: number;
  /** the day is a weekend or a holiday */
  off: boolean;
}

/** The duties of a month written by hand (no date): they count only when the whole month is inside the period. */
export interface TallyHand {
  ym: string;
  total: number;
  hol: number;
  cells: Record<string, number>;
}

/** One person with every duty, on any day. */
export interface TallyPerson {
  key: string;
  rank: string;
  name: string;
  active: boolean;
  days: TallyDay[];
  hand: TallyHand[];
  /** he has duties from before the app (no date): they are not counted */
  before: boolean;
  /** The office of the person in a total. */
  sub?: string;
}

/** One middle cell of a row. */
export interface TallyCell {
  n: number;
  hol: number;
  codes: string[];
}

/** The numbers of one person in a period. `days` holds only the days of the period. */
export interface TallyRow extends TallyPerson {
  total: number;
  week: number;
  hol: number;
  cells: Record<string, TallyCell>;
  /** the last duty up to today and the first after it, on any day (not only of the period) */
  last: ISODate | null;
  next: ISODate | null;
}

/** The column key of a day: the month («YYYY-MM»), the Monday of its week, or the day itself. */
export const bucketOf = (d: ISODate, by: Split): string =>
  by === 'm' ? d.slice(0, 7) : by === 'w' ? addDays(d, -((weekday(d) + 6) % 7)) : d;

const lastDayOf = (ym: string): ISODate => addDays(addDays(ym + '-28', 4).slice(0, 7) + '-01', -1);

/** The hand months that are whole inside the period. */
const handIn = (p: TallyPerson, from: ISODate, to: ISODate) =>
  p.hand.filter((h) => h.ym + '-01' >= from && lastDayOf(h.ym) <= to);

const cellOf = (r: TallyRow, id: string): TallyCell => (r.cells[id] ??= { n: 0, hol: 0, codes: [] });

/** One day added to a row. */
function addDay(r: TallyRow, x: TallyDay, by: Split) {
  r.total += x.n;
  r.hol += x.hol;
  if (!x.off) r.week += x.n;
  if (by !== 's') {
    const c = cellOf(r, bucketOf(x.d, by));
    c.n += x.n;
    c.hol += x.hol;
    c.codes.push(...x.codes);
    return;
  }
  // a service column counts every duty, also on a day that counts 1
  for (const ids of x.ids)
    for (const id of ids) {
      const c = cellOf(r, id);
      c.n += 1;
      if (x.off) c.hol += 1;
    }
}

/** A month written by hand: in the totals, its service and its month; no day or week. */
function addHand(r: TallyRow, h: TallyHand, by: Split) {
  r.total += h.total;
  r.hol += h.hol;
  r.week += Math.max(0, h.total - h.hol);
  if (by === 'm') {
    const c = cellOf(r, h.ym);
    c.n += h.total;
    c.hol += h.hol;
  }
  if (by === 's') for (const [id, n] of Object.entries(h.cells)) cellOf(r, id).n += n;
}

/** The numbers of everybody for `from`..`to` (both included), with the middle cells of the split `by`. */
export function tallyRows(people: TallyPerson[], from: ISODate, to: ISODate, by: Split, today: ISODate): TallyRow[] {
  return people.map((p) => {
    const days = p.days.filter((x) => x.d >= from && x.d <= to);
    const hand = handIn(p, from, to);
    const r: TallyRow = { ...p, days, hand, total: 0, week: 0, hol: 0, cells: {}, last: null, next: null };
    for (const x of p.days)
      if (x.d <= today) r.last = x.d;
      else r.next ??= x.d;
    for (const x of days) addDay(r, x, by);
    for (const h of hand) addHand(r, h, by);
    return r;
  });
}

/** Every day, week or month of the period, also the empty ones. */
export function bucketsOf(from: ISODate, to: ISODate, by: Split): string[] {
  const out = new Set<string>();
  for (let d = from; d <= to; d = addDays(d, 1)) out.add(bucketOf(d, by));
  return [...out];
}

/** The rows that belong in the table: the ones in strength and whoever has a duty in the period. */
export const tallyShown = (rows: TallyRow[]): TallyRow[] => rows.filter((r) => r.active || r.total > 0);
