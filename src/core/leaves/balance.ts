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
import { commonPerMonth, rulesOf, leaveKeyOf, ruleOf, type FullRule } from './rules';
import { daysOfStatuses, enlistOf, notServiceParts, periodsOf, serveMonths } from './service';

type Core = Pick<AppState, 'statuses' | 'people' | 'settings'>;

/**
 * Days he took of one leave key: the calendar days of his statuses of that key (each day once; an open status runs to
 * `today` when `today` is given, else to its `to`) + the days on his card «Πήρε πριν έρθει» (`leaveBefore`).
 * `skipId` = a status the window is changing (Διόρθωση, Παράταση): its days are not counted, so the new days are not added twice.
 */
export function usedDays(
  s: Core,
  p: Pick<Person, 'id' | 'leaveBefore'>,
  key: string,
  today?: ISODate,
  skipId?: string,
): number {
  const mine = statusesOf(s.statuses, p.id)
    .filter((st) => st.id !== skipId && leaveKeyOf(st) === key)
    .map((st) => ({ from: st.from, to: st.open && today && today > st.to ? today : st.to }));
  const days = daysOfStatuses(mine, '0001-01-01', '9999-12-31');
  const before = p.leaveBefore?.[key];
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

/** The right of `p` to days of `key` by its rule (full periods, as the ΚΥΑ says). `child` has no data yet: null. */
export function rightOf(s: Core, p: Person, key: string, today: ISODate): Right {
  const e = ruleOf(s.settings, key).earn;
  const enlist = enlistOf(p, s);
  const serve = serveMonths(p);
  if (e.k === 'total') return { total: e.days, now: e.days };
  if (e.k === 'per')
    return {
      total: e.days * periodsOf(serve, e.months, e.rest),
      now: enlist ? earnedNow(e, fullMonths(enlist, today), serve) : null,
    };
  if (e.k === 'border') {
    if (!s.settings.border) return { total: null, now: null };
    const end = enlist ? addDays(addMonths(enlist, serve), -1) : null;
    return { total: end ? e.days * borderMonthsAt(s, p, end) : null, now: e.days * borderMonthsAt(s, p, today) };
  }
  return { total: null, now: null };
}

/** The common limit of leave days for his whole service: days for each month × months of service. */
export const commonLimit = (s: Core, p: Pick<Person, 'serve'>): number => commonPerMonth(s.settings) * serveMonths(p);

/** Days taken of every kind that counts in the common limit (`leaveBefore` included; `skipId` as in `usedDays`). */
export function commonUsed(s: Core, p: Pick<Person, 'id' | 'leaveBefore'>, today?: ISODate, skipId?: string): number {
  return Object.values(rulesOf(s.settings))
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
}

/** The balance of `p`: a row for every kind the unit has (`rows`) and the common limit. */
export function balanceOf(
  s: Core,
  p: Person,
  today: ISODate,
): { rows: BalanceRow[]; common: { used: number; limit: number } } {
  const rows = Object.values(rulesOf(s.settings)).map((r: FullRule) => ({
    key: r.key,
    name: r.name,
    used: usedDays(s, p, r.key, today),
    right: rightOf(s, p, r.key, today),
    max: r.max,
    inLimit: r.inLimit,
  }));
  return { rows, common: { used: commonUsed(s, p, today), limit: commonLimit(s, p) } };
}
