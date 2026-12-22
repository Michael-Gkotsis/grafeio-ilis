// The numbers of one soldier over the days of the table.
//
// Purpose: `holDuties`, `canDays`, `sinceLast`, `awayDays`, `leaveDays`, `medDays`, `penalties`, `kanLeft`, `dischargeIn`
//   and the lists behind them (`dayStatuses`).
// Does NOT: judge rules or write anything.
// Owner layer: core/tableview (pure).
// Why: the value of a cell and the list behind it use the same filters.
// Covering tests: test/tableview-equality.test.ts, test/tableview-run.test.ts.
import { addDays, dayOrd, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import { TYPES, type Status } from '../model/status';
import { availDays } from '../duty/fairness';
import { dischargeDay } from '../leaves/discharge';
import { leaveFacts } from '../leaves/facts';
import { daysOfStatuses } from '../leaves/service';
import { live } from '../people/kinds';
import { statusesOf } from '../duty/statuses';
import type { Ctx } from './ctx';
import { plannedOut } from './looks';
import type { CellV } from './types';

/** Duties of the period on weekends and holidays. */
export const holDuties = (c: Ctx, p: Person): number => c.range.get(p.id)?.hol ?? 0;

/** The first day of the period that counts for him (the later of the period and the day he came). */
export const startFor = (c: Ctx, p: Person): ISODate => (p.inOn && p.inOn > c.period.from ? p.inOn : c.period.from);

/** The days of the period on which he could do a duty (the last day of the period counts). */
export const canDays = (c: Ctx, p: Person): number => availDays(c.s, p.id, startFor(c, p), addDays(c.period.to, 1));

/** The last dated duty on or before the reference day. */
export function lastDuty(c: Ctx, pid: number): { d: ISODate; k: string } | null {
  let last: { d: ISODate; k: string } | null = null;
  for (const e of c.stats.get(pid)?.log || []) if (e.d <= c.period.ref && (!last || e.d >= last.d)) last = e;
  return last;
}
/** Days since his last dated duty; null when he never served. */
export const sinceLast = (c: Ctx, p: Person): CellV => {
  const l = lastDuty(c, p.id);
  return l ? dayOrd(c.period.ref) - dayOrd(l.d) : null;
};

/** The absences of a soldier that overlap the period. */
export const awayIn = (c: Ctx, p: Person): Status[] =>
  (c.absences.get(p.id) || []).filter((x) => x.from <= c.period.to && x.to >= c.period.from);

/** The leaves (every kind) among his absences. */
export const leavesIn = (c: Ctx, p: Person): Status[] => awayIn(c, p).filter((x) => TYPES[x.type].cat === 'abs');

const MED_OTHER = new Set(['NOS', 'STEP']);
/** His medical records that overlap the period (an open one runs to the end of the period). */
export function medIn(c: Ctx, p: Person): Status[] {
  return statusesOf(
    c.once('live', () => live(c.s)),
    p.id,
  )
    .filter((x) => !x.pending && (TYPES[x.type].cat === 'med' || MED_OTHER.has(x.type)))
    .map((x) => (x.open ? { ...x, to: c.period.to } : x))
    .filter((x) => x.from <= c.period.to && x.to >= c.period.from);
}
/** The penalties that start inside the period. */
export const punIn = (c: Ctx, p: Person): Status[] =>
  statusesOf(
    c.once('live', () => live(c.s)),
    p.id,
  ).filter((x) => !x.pending && x.type === 'PUN' && x.from >= c.period.from && x.from <= c.period.to);

const days = (c: Ctx, l: Status[]): number => daysOfStatuses(l, c.period.from, c.period.to);
export const awayDays = (c: Ctx, p: Person): number => days(c, awayIn(c, p));
export const leaveDays = (c: Ctx, p: Person): number => days(c, leavesIn(c, p));
export const medDays = (c: Ctx, p: Person): number => days(c, medIn(c, p));
export const penalties = (c: Ctx, p: Person): number => punIn(c, p).length;

/** Days of Κανονική left on the reference day; null when he has no such right. */
export const kanLeft = (c: Ctx, p: Person): CellV => leaveFacts(c.s, p, c.period.ref).lvKan;

/** The day he leaves: a planned move out, else the discharge day. */
export function leaveDayOf(c: Ctx, p: Person): { on: ISODate; why: string[] } | null {
  const m = plannedOut(p);
  return m ? { on: m.on, why: ['Μέρα από το «Εκτός δύναμης…»'] } : dischargeDay(c.s, p);
}
/** Days from the reference day to the day he leaves; null when it is not known. */
export const dischargeIn = (c: Ctx, p: Person): CellV => {
  const d = leaveDayOf(c, p);
  return d ? dayOrd(d.on) - dayOrd(c.period.ref) : null;
};
