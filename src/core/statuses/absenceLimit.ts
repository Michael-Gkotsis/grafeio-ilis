// The limit of the law for a soldier who is away without leave (άγνοια, αδικαιολόγητη απουσία).
//
// Purpose: `absenceOn` = for the record in force today: the first day of the unbroken chain, the limit of days and the day
//   the limit is reached.
// Does NOT: change the status of the man, or name what the law calls him. λιποταξία records get nothing.
// Owner layer: core/statuses (no fs, no Electron, no React).
// Why: ν. 2287/1995 (ΦΕΚ Α΄ 20/1995) άρθρο 33: 6 days; 15 for a soldier with less than 3 months of service, or when the
//   absence starts right after a leave, a secondment or a move. The app only warns.
// @decision Michael 23/12 (ΦΕΚ proposal 13).
// Covering test: test/absence-limit.test.ts.
import { addDays, dayOrd, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { TYPES, type Status } from '../model/status';
import { fullMonths } from '../leaves/months';
import { enlistOf } from '../leaves/service';
import { awayLimitsOf } from './awayLimits';

/** The status types the limit is about: άγνοια and αδικαιολόγητη απουσία. */
const ABSENCE = new Set(['AGN', 'ADK']);
/** A soldier with less service than this (full months) has the longer limit. */
const NEW_MONTHS = 3;

export interface Absence {
  /** The record in force today. */
  st: Status;
  /** First day of the unbroken chain. */
  first: ISODate;
  /** Days of the limit. */
  limit: number;
  /** The day the limit is reached (`first` + limit − 1). */
  day: ISODate;
  /** Day of the absence today (the first day is 1). */
  dayNo: number;
}

type State = Pick<AppState, 'statuses' | 'settings'>;

const covers = (x: Status, d: ISODate): boolean => x.from <= d && (!!x.open || x.to >= d);

/** The first day of the chain of absence records that ends at `now` (records that touch or overlap). */
function chainStart(mine: readonly Status[], now: Status): ISODate {
  let first = now.from;
  for (;;) {
    const before = addDays(first, -1);
    const earlier = mine.find((x) => x.from < first && (x.open || x.to >= before));
    if (!earlier) return first;
    first = earlier.from;
  }
}

/** True when the absence starts right after a leave, a secondment or the day he came back from a move. */
function afterLeave(s: State, p: Person, first: ISODate): boolean {
  const eve = addDays(first, -1);
  const ended = s.statuses.some(
    (x) =>
      x.pid === p.id &&
      !x.pending &&
      !x.open &&
      (TYPES[x.type].cat === 'abs' ? !ABSENCE.has(x.type) && x.type !== 'LIP' : x.type === 'APS') &&
      (x.to === first || x.to === eve),
  );
  return ended || (p.moves || []).some((m) => m.dir === 'in' && m.on === first);
}

/** True when the longer limit holds. An unknown enlistment day = not a new soldier. */
function longer(s: State, p: Person, first: ISODate): boolean {
  const enlist = enlistOf(p, s);
  return (!!enlist && fullMonths(enlist, first) < NEW_MONTHS) || afterLeave(s, p, first);
}

/**
 * The absence of an active soldier in force today, with its limit; null when he is not away like that or the unit emptied
 * the number.
 */
export function absenceOn(s: State, p: Person, today: ISODate): Absence | null {
  if (!p.active) return null;
  const mine = s.statuses.filter((x) => x.pid === p.id && !x.pending && ABSENCE.has(x.type));
  const st = mine.find((x) => covers(x, today));
  if (!st) return null;
  const first = chainStart(mine, st);
  const l = awayLimitsOf(s.settings);
  const limit = longer(s, p, first) ? l.absNew : l.abs;
  if (limit === null) return null;
  return { st, first, limit, day: addDays(first, limit - 1), dayNo: dayOrd(today) - dayOrd(first) + 1 };
}
