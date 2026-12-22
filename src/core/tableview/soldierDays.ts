// The numbers of one soldier that need a walk over the days: seats, exits, weapon moves.
//
// Purpose: `seatUnits` (the duty units of the period with their seats), `armedUnits`, `unarmedUnits`, `aboveDays`,
//   `exitDays`, `lastExit`, `weaponMovesOf`.
// Does NOT: make columns (catalogueSoldierPeriod.ts).
// Owner layer: core/tableview (pure).
// Why: the value of a cell and the list behind it read the same days.
// Covering test: test/tableview-catalogue-equality.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import { coversDay, type Status } from '../model/status';
import { autoFromOf } from '../outs/autoOut';
import { KIND_NAME } from '../model/duty';
import { postTxt } from '../model/blocks';
import { postBy } from '../duty/posts';
import type { DutyStat } from '../duty/dutyStats';
import { daysIn } from './period';
import type { Ctx } from './ctx';

/** One duty of a soldier: the day and its seats (two seats that count as one duty are one unit). */
export interface SeatUnit {
  d: ISODate;
  seats: { text: string; armed: boolean | null }[];
}

const seatOf = (c: Ctx, e: DutyStat['log'][number]) => {
  const post = e.k ? postBy(c.s, e.k) : undefined;
  return post ? { text: postTxt(post), armed: post.armed } : { text: KIND_NAME[e.kind], armed: null };
};

/** The duties of the period, a day merged by «Μετρά για 1» once. */
export function seatUnits(c: Ctx, pid: number): SeatUnit[] {
  const st = c.range.get(pid);
  const merged = new Set(st?.once);
  const out = new Map<string, SeatUnit>();
  for (const [i, e] of (st?.log || []).entries()) {
    const key = merged.has(e.d) ? e.d : e.d + '#' + i;
    const g = out.get(key);
    if (g) g.seats.push(seatOf(c, e));
    else out.set(key, { d: e.d, seats: [seatOf(c, e)] });
  }
  return [...out.values()].sort((a, b) => a.d.localeCompare(b.d));
}

/** The duties with an armed seat. */
export const armedUnits = (c: Ctx, p: Person): SeatUnit[] =>
  seatUnits(c, p.id).filter((u) => u.seats.some((s) => s.armed === true));
/** The duties with a seat and no armed seat (a duty with no seat is neither). */
export const unarmedUnits = (c: Ctx, p: Person): SeatUnit[] =>
  seatUnits(c, p.id).filter((u) => u.seats.some((s) => s.armed === false) && !u.seats.some((s) => s.armed === true));

/** The days of the period with a seat of an office above us (`x` in the duty log). */
export const aboveDays = (c: Ctx, p: Person): ISODate[] =>
  daysIn(c.period.from, c.period.to).flatMap((d) =>
    (c.s.dutyLog?.[d] || []).filter((e) => e.pid === p.id && e.x).map(() => d),
  );

/** The days of the period up to the reference day on which he is in the exit set `metricId`. */
export const exitDays = (c: Ctx, p: Person, metricId: 'out.out' | 'out.dn'): ISODate[] =>
  daysIn(c.period.from, [c.period.ref, c.period.to].sort()[0]).filter((d) => c.day(d).set(metricId).has(p.id));

/** How far back the last exit is looked for. */
const BACK_DAYS = 365;

/** The exit records of each soldier (έξοδος and ΔΝ). */
const exitRecords = (c: Ctx): Map<number, Status[]> =>
  c.once('exits', () =>
    c.s.statuses.reduce((m, x) => {
      if (x.type !== 'OUT' && x.type !== 'DN') return m;
      const l = m.get(x.pid);
      if (l) l.push(x);
      else m.set(x.pid, [x]);
      return m;
    }, new Map<number, Status[]>()),
  );

/**
 * The last day he went out (έξοδος or ΔΝ) up to the reference day, at most one year back; null if none. Only a day with
 * an exit record, or a day of the automatic exit holders, is measured: the others have nobody to find.
 */
export function lastExit(c: Ctx, p: Person): ISODate | null {
  const floor = addDays(c.period.ref, -BACK_DAYS);
  const from = p.inOn && p.inOn > floor ? p.inOn : floor;
  const auto = autoFromOf(c.s);
  const own = exitRecords(c).get(p.id) || [];
  for (let d = c.period.ref; d >= from; d = addDays(d, -1)) {
    const can = (!!auto && d >= auto) || own.some((x) => coversDay(x, d));
    if (can && c.day(d).set('out.outs').has(p.id)) return d;
  }
  return null;
}

/** The weapon exits of the period. */
export const weaponMovesOf = (c: Ctx, p: Person) =>
  (c.s.weaponLog || []).filter((m) => m.pid === p.id && m.outDay >= c.period.from && m.outDay <= c.period.to);
