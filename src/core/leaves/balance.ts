// The balance of leave and ΤΑΠ of one soldier: used, right, common limit, months in the border area (G1).
//
// Purpose: `usedDays`, `rightOf`, `borderMonths`, `commonLimit`, `commonUsed`, `balanceOf`.
// Does NOT: judge a new leave (check.ts), remind (tap.ts) or write anything.
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: Michael 17/12: each kind has its own rule; the clerk reads one balance for the card, the check and the papers.
// Covering test: test/leave-rules.test.ts.
import { statusesOf } from '../duty/statuses';
import { addDays, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { addMonths, fullMonths } from './months';
import { commonPerMonth, isReadyRow, rulesOf, leaveKeyOf, ruleOf, type FullRule } from './rules';
import { leaveSetOf, yearSpan, type Who, type YearSpan } from './sets';
import { daysOfStatuses, enlistOf, notServiceParts, periodsOf, serveMonths } from './service';

type Core = Pick<AppState, 'statuses' | 'people' | 'settings'>;

/** The rule of `key` in the set of rules the man follows. */
export const ruleFor = (s: Core, p: Person, key: string): FullRule =>
  ruleOf(s.settings, key, leaveSetOf(p, s.settings.lists));

/** The leave year that holds `day` when his rule of `key` counts by the year; null = all his days count together. */
export const yearFor = (s: Core, p: Person, key: string, day: ISODate): YearSpan | null =>
  ruleFor(s, p, key).earn.k === 'year' ? yearSpan(p, leaveSetOf(p, s.settings.lists), day) : null;

/**
 * Days he took of one leave key: the calendar days of his statuses of that key (each day once; an open status runs to
 * `today` when `today` is given, else to its `to`) + the days on his card «Πήρε πριν έρθει» (`leaveBefore`).
 * `skipId` = a status the window is changing (Διόρθωση, Παράταση): its days are not counted, so the new days are not added twice.
 * `year` = only the days inside this leave year (`yearFor`); the days before he came belong to the year he came (`inOn`).
 * The days not charged (`Status.free`) come out of the year that holds the first day of the leave.
 */
export function usedDays(
  s: Core,
  p: Pick<Person, 'id' | 'leaveBefore' | 'inOn'>,
  key: string,
  today?: ISODate,
  skipId?: string,
  year?: YearSpan | null,
): number {
  const mine = statusesOf(s.statuses, p.id)
    .filter((st) => st.id !== skipId && leaveKeyOf(st) === key)
    .map((st) => ({ from: st.from, to: st.open && today && today > st.to ? today : st.to, free: st.free }));
  const lo = year?.from || '0001-01-01';
  const hi = year?.to || '9999-12-31';
  const free = mine.reduce((n, st) => n + (st.free && st.from >= lo && st.from <= hi ? st.free : 0), 0);
  const days = Math.max(0, daysOfStatuses(mine, lo, hi) - free);
  const before = year && p.inOn && (p.inOn < year.from || p.inOn > year.to) ? 0 : p.leaveBefore?.[key];
  return days + (typeof before === 'number' && before > 0 ? before : 0);
}

/** The day he came to the unit: the later of his strength day and his enlistment; null when neither is known. */
const arrivalOf = (p: Person, s: Core): ISODate | null => {
  const a = p.inOn || null;
  const e = enlistOf(p, s);
  return a && e ? [a, e].sort()[1] : a || e; // ISO days sort as text
};

/** The day his border service starts: the later of his arrival and `settings.border.from`; null with no border or no arrival. */
export function borderStart(s: Core, p: Person): ISODate | null {
  const b = s.settings.border;
  const arrival = arrivalOf(p, s);
  return b && arrival ? [arrival, b.from].sort()[1] : null;
}

/**
 * Full months in a border area until `until`: from the later of his arrival and `settings.border.from`, minus the days that
 * do not count as service, + `borderBefore`. 0 with no border switch or for a permanent resident (no ΤΑΠ).
 */
export function borderMonthsAt(s: Core, p: Person, until: ISODate): number {
  const b = s.settings.border;
  if (!b || p.resident) return 0;
  const before = Math.max(0, p.borderBefore || 0);
  const start = borderStart(s, p);
  if (!start) return before;
  const lost = notServiceParts(s, p.id, start, until).typed;
  return fullMonths(start, addDays(until, -lost)) + before;
}

/** Full months in a border area until `today` (see `borderMonthsAt`). */
export const borderMonths = (s: Core, p: Person, today: ISODate): number => borderMonthsAt(s, p, today);

/** The right to days of one kind: `total` = the whole service, `now` = what he has earned by `today`; null = no rule or unknown. */
export interface Right {
  total: number | null;
  now: number | null;
}

/** Days earned after `done` full months: full periods only; the leftover month counts (`rest`) when the service is complete. */
const earnedNow = (e: { days: number; months: number; rest?: true }, done: number, serve: number): number =>
  e.days * periodsOf(done, e.months, e.rest && done >= serve);

/**
 * The right of one leave year. `grow` fills the year by a sixth for each 2 full months: for an ΕΠΟΠ in the calendar year he came in
 * (the day of enlistment on his card), for an ΟΒΑ in each year from his ανακατάταξη. With no such day the whole number counts at once.
 */
function yearRight(e: { days: number; grow?: 'first' | 'every' }, p: Person, year: YearSpan, today: ISODate): Right {
  const start = p.enlist;
  const inYear = !!start && start >= year.from && start <= year.to;
  if (!e.grow || !start || (e.grow === 'first' && !inYear)) return { total: e.days, now: e.days };
  const from = inYear ? start : year.from;
  const earned = (until: ISODate) => Math.min(e.days, Math.floor((e.days / 6) * Math.floor(fullMonths(from, until) / 2)));
  return { total: earned(year.to), now: earned(today < year.to ? today : year.to) };
}

/** The right of `p` to days of `key` by its rule (full periods, as the ΚΥΑ says). `child` has no data yet: null. */
export function rightOf(s: Core, p: Person, key: string, today: ISODate): Right {
  const e = ruleFor(s, p, key).earn;
  const con = leaveSetOf(p, s.settings.lists) === 'con';
  // the ΕΣΣΟ and the months of θητεία say nothing about an ΕΠΟΠ or ΟΒΑ: only the day on his card
  const enlist = con ? enlistOf(p, s) : p.enlist || null;
  const serve = con ? serveMonths(p) : 0;
  if (e.k === 'year') return yearRight(e, p, yearFor(s, p, key, today)!, today);
  if (e.k === 'total') return { total: e.days, now: e.days };
  if (e.k === 'per')
    return {
      total: con ? e.days * periodsOf(serve, e.months, e.rest) : null,
      now: enlist ? earnedNow(con ? e : { ...e, rest: undefined }, fullMonths(enlist, today), serve) : null,
    };
  if (e.k === 'border') {
    if (!s.settings.border) return { total: null, now: null };
    const end = con && enlist ? addDays(addMonths(enlist, serve), -1) : null;
    return { total: end ? e.days * borderMonthsAt(s, p, end) : null, now: e.days * borderMonthsAt(s, p, today) };
  }
  return { total: null, now: null };
}

/** The common limit of leave days for his whole service: days for each month × months of service; null = an ΕΠΟΠ or ΟΒΑ has none. */
export const commonLimit = (s: Core, p: Pick<Person, 'serve'> & Who): number | null =>
  leaveSetOf(p, s.settings.lists) === 'con' ? commonPerMonth(s.settings) * serveMonths(p) : null;

/** Days taken of every kind that counts in the common limit (`leaveBefore` included; `skipId` as in `usedDays`). */
export function commonUsed(s: Core, p: Pick<Person, 'id' | 'leaveBefore'> & Who, today?: ISODate, skipId?: string): number {
  return Object.values(rulesOf(s.settings, leaveSetOf(p, s.settings.lists)))
    .filter((r) => r.inLimit)
    .reduce((n, r) => n + usedDays(s, p, r.key, today, skipId), 0);
}

/** One row of the balance: a kind with the days used, the right and the most. */
export interface BalanceRow {
  key: string;
  name: string;
  used: number;
  right: Right;
  max: number | null;
  inLimit: boolean;
  /** The leave year the numbers are for; null = his whole service. */
  year: YearSpan | null;
}

/** The balance of `p`: a row for every kind the unit has (`rows`) and the common limit (null = he has none). */
export function balanceOf(
  s: Core,
  p: Person,
  today: ISODate,
): { rows: BalanceRow[]; common: { used: number; limit: number } | null } {
  const rows = Object.values(rulesOf(s.settings, leaveSetOf(p, s.settings.lists))).flatMap((r: FullRule) => {
    const year = yearFor(s, p, r.key, today);
    const used = usedDays(s, p, r.key, today, undefined, year);
    // a ready kind of the ΚΥΑ shows only when he took days of it: no rows of 0 on the card and on the papers
    if (!used && isReadyRow(s.settings, r.key)) return [];
    const right = rightOf(s, p, r.key, today);
    return [{ key: r.key, name: r.name, year, used, right, max: r.max, inLimit: r.inLimit }];
  });
  const limit = commonLimit(s, p);
  return { rows, common: limit === null ? null : { used: commonUsed(s, p, today), limit } };
}
