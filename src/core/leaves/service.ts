// The service of one soldier: months, enlistment day and the days that do not count as service (G1, G2).
//
// Purpose: `serveMonths`, `enlistOf`, `daysOfStatuses` (days of a set of statuses with overlaps counted once),
//   `notServiceParts` / `notServiceDays`.
// Does NOT: judge leaves (check.ts) or find the discharge day (discharge.ts).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: the discharge day, the border months and the right to leave all stand on the same count of service.
// Covering test: test/leave-rules.test.ts.
import { statusesOf } from '../duty/statuses';
import { dayOrd, type ISODate } from '../lib/dates';
import { essoMonthsOf } from '../people/unitMode';
import { parseEsso, sameEsso } from '../esso/esso';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { leaveKeyOf, notServiceTypes, ruleOf } from './rules';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, '0');

/** Months of service: 8, 9 or 12 (missing or anything else = 12). */
export const serveMonths = (p: Pick<Person, 'serve'>): 8 | 9 | 12 => (p.serve === 8 || p.serve === 9 ? p.serve : 12);

/**
 * The day he enlisted: the day on his card, else the first day of his ΕΣΣΟ series (the `from` of the current ΕΣΣΟ in the
 * settings when it is his series, else the 1st of the enlist month of the series, `essoMonthsOf`). null when he has neither.
 */
export function enlistOf(p: Pick<Person, 'enlist' | 'essos'>, s: Pick<AppState, 'settings'>): ISODate | null {
  if (p.enlist && ISO.test(p.enlist)) return p.enlist;
  const e = parseEsso(p.essos);
  if (!e) return null;
  const cur = s.settings.essos;
  if (cur?.from && ISO.test(cur.from) && sameEsso(cur, e)) return cur.from;
  return e.y + '-' + pad(essoMonthsOf(s.settings)[e.s]) + '-01';
}

/**
 * Calendar days of `list` that fall in `[from, until]`, each day once (two overlapping statuses count their common days
 * once). An open status ends at its `to`.
 */
export function daysOfStatuses(list: Pick<Status, 'from' | 'to'>[], from: ISODate, until: ISODate): number {
  const lo = dayOrd(from);
  const hi = dayOrd(until);
  const spans = list
    .map((st) => [Math.max(dayOrd(st.from), lo), Math.min(dayOrd(st.to || st.from), hi)] as const)
    .filter(([a, b]) => b >= a)
    .sort((x, y) => x[0] - y[0]);
  let n = 0;
  let reach = lo - 1;
  for (const [a, b] of spans) {
    const start = Math.max(a, reach + 1);
    if (b >= start) n += b - start + 1;
    reach = Math.max(reach, b);
  }
  return n;
}

/**
 * Days that do not count as service up to `until`: `typed` = days of the statuses of `settings.notService` (from `from` on),
 * `excess` = days of a kind above its `asService` allowance for his whole service (Αναρρωτική: 3 days for each 2 months).
 */
export function notServiceParts(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  pid: number,
  from: ISODate,
  until: ISODate,
): { typed: number; excess: number } {
  const mine = statusesOf(s.statuses, pid);
  const types = notServiceTypes(s.settings);
  const typed = daysOfStatuses(
    mine.filter((st) => types.includes(st.type)),
    from,
    until,
  );
  const p = s.people.find((x) => x.id === pid);
  const months = p ? serveMonths(p) : 12;
  const rules = Object.values(
    Object.fromEntries(
      mine
        .map((st) => leaveKeyOf(st))
        .filter((k): k is string => !!k)
        .map((k) => [k, ruleOf(s.settings, k)]),
    ),
  );
  const excess = rules.reduce((sum, r) => {
    if (!r.asService) return sum;
    const used = daysOfStatuses(
      mine.filter((st) => leaveKeyOf(st) === r.key),
      '0001-01-01',
      until,
    );
    return sum + Math.max(0, used - r.asService.days * Math.floor(months / r.asService.months));
  }, 0);
  return { typed, excess };
}

/** Days that do not count as service up to `until` (typed statuses + the excess above `asService`). */
export function notServiceDays(
  s: Pick<AppState, 'statuses' | 'people' | 'settings'>,
  pid: number,
  until: ISODate,
): number {
  const r = notServiceParts(s, pid, '0001-01-01', until);
  return r.typed + r.excess;
}
