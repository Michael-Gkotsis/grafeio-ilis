// Leave overlap («Επικάλυψη αδειών», Michael 28/11): when two absences of the same person fall on the same days, the
// grids show one of them (`Status.top`, core/duty/statuses.ts statusesOn).
// Purpose: `isAbsence`, `nextTop` and `overlapsOf` (the overlaps that still hold, for the box above the «Άδειες» list).
// Does NOT: change duties, outs or the strength: both statuses keep the person absent.
// Owner layer: core/statuses. Why: pure rule shared by the commands (declare, decideRequest, setLeaveTop) and the screens.
// Covering test: test/proanaxorisi-overlap.test.ts.
import { TYPES, type Status } from '../model/status';
import { statusesOn } from '../duty/statuses';
import type { ISODate } from '../lib/dates';

const OPEN_END: ISODate = '9999-12-31';

/** Absence = leave (regular, honorary, sick) or hospital; the early-departure days count too. */
export const isAbsence = (x: Pick<Status, 'type'>) => TYPES[x.type].cat === 'abs' || x.type === 'NOS';

/** One overlap: the person, the shared days (`to` = `from` day for an open status) and the two statuses. */
export interface Overlap {
  pid: number;
  from: ISODate;
  to: ISODate;
  /** The first one is the one the grids show. */
  list: Status[];
}

const endOf = (x: Pick<Status, 'to' | 'open'>) => (x.open ? OPEN_END : x.to);

/**
 * The next `top` of a person: higher than all of theirs, so this status shows first (statusesOn).
 * @see test/proanaxorisi-overlap.test.ts
 */
export const nextTop = (statuses: Status[], pid: number) =>
  1 + Math.max(0, ...statuses.filter((x) => x.pid === pid).map((x) => x.top || 0));

/** One ends on `day` at an hour and the other starts that day at the same hour or later: they only meet (PR 2.5, the hospital closed at the hour of the sick leave). */
const endsBefore = (a: Status, b: Status) => !a.open && !!a.toTime && !!b.fromTime && a.to === b.from && a.toTime <= b.fromTime;
const meetAtHour = (a: Status, b: Status) => endsBefore(a, b) || endsBefore(b, a);

/** Pairs of absences of the same person that overlap and have not ended (on days from today on), sorted by day. */
export function overlapsOf(statuses: Status[], today: ISODate): Overlap[] {
  const byPid = statuses
    .filter((x) => !x.pending && isAbsence(x) && endOf(x) >= today)
    .reduce((m, x) => m.set(x.pid, [...(m.get(x.pid) || []), x]), new Map<number, Status[]>());
  const out = [...byPid].flatMap(([pid, l]) =>
    l.flatMap((a, i) =>
      l.slice(i + 1).flatMap((b) => {
        const from = a.from > b.from ? a.from : b.from;
        const e = endOf(a) < endOf(b) ? endOf(a) : endOf(b);
        if (from > e) return [];
        if (from === e && meetAtHour(a, b)) return [];
        const day = from > today ? from : today;
        const first = statusesOn(statuses, pid, day).filter((x) => x === a || x === b);
        return [{ pid, from, to: e === OPEN_END ? day : e, list: first.length === 2 ? first : [a, b] }];
      }),
    ),
  );
  return out.sort((x, y) => x.from.localeCompare(y.from) || x.pid - y.pid);
}
