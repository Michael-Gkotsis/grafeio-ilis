// The days a table is about.
//
// Purpose: `resolvePeriod` = first day, last day and reference day of a `PeriodSpec`; `daysIn`.
// Does NOT: count anything.
// Owner layer: core/tableview (pure).
// Why: every column, row and list must use the same days.
// Covering test: test/tableview-run.test.ts.
import { addDays, dayOrd, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { PeriodSpec, TableDef, TableError, When } from './types';

/** The most days of a range or of «ahead». */
export const MAX_RANGE = 366;
/** The longest «από την αρχή της σειράς» that is still computed. */
const MAX_ESSO = 732;

/** A resolved period. */
export interface Period {
  ok: true;
  from: ISODate;
  to: ISODate;
  ref: ISODate;
}

const pad = (n: number) => String(n).padStart(2, '0');
const monthStart = (y: number, m: number): ISODate => {
  const yy = y + Math.floor((m - 1) / 12);
  const mm = (((m - 1) % 12) + 12) % 12;
  return yy + '-' + pad(mm + 1) + '-01';
};
const monthEnd = (first: ISODate): ISODate => addDays(monthStart(+first.slice(0, 4), +first.slice(5, 7) + 1), -1);
const fail = (error: string): TableError => ({ ok: false, error });

/** The days from `from` to `to`, both included. */
export const daysIn = (from: ISODate, to: ISODate): ISODate[] =>
  Array.from({ length: Math.max(0, dayOrd(to) - dayOrd(from) + 1) }, (_, i) => addDays(from, i));

function span(s: Pick<AppState, 'settings'>, p: PeriodSpec, today: ISODate): [ISODate, ISODate] | TableError {
  if (p.k === 'today') return [today, today];
  if (p.k === 'ahead') return [addDays(today, 1), addDays(today, p.days)];
  if (p.k === 'range') return [p.from, p.to];
  if (p.k === 'year') return [today.slice(0, 4) + '-01-01', today.slice(0, 4) + '-12-31'];
  if (p.k === 'month') {
    const first = (p.ym || today.slice(0, 7)) + '-01';
    return [first, monthEnd(first)];
  }
  if (p.k === 'months3') {
    const y = +today.slice(0, 4);
    const m = +today.slice(5, 7);
    return [monthStart(y, m - 2), monthEnd(monthStart(y, m))];
  }
  const from = s.settings.essos?.from;
  if (!from) return fail('Δεν υπάρχει η μέρα κατάταξης της σειράς');
  return [from, today < from ? from : today];
}

/** The first, last and reference day of `p` on `today`. */
export function resolvePeriod(s: Pick<AppState, 'settings'>, p: PeriodSpec, when: When): Period | TableError {
  // a paper counts its period from its own day
  const day = when.paper ?? when.today;
  const r = span(s, p, day);
  if (!Array.isArray(r)) return r;
  const [from, to] = r;
  const n = dayOrd(to) - dayOrd(from) + 1;
  if (n < 1) return fail('Η αρχή του διαστήματος είναι μετά το τέλος');
  if (n > (p.k === 'esso' ? MAX_ESSO : MAX_RANGE)) return fail('Το διάστημα είναι πιο μεγάλο από έναν χρόνο');
  const holds = from <= day && day <= to;
  return { ok: true, from, to, ref: holds ? day : p.k === 'ahead' ? from : to };
}

/** The period of a table: `def.day` is the reference day when it is inside the period (not in a table of days). */
export function periodOf(s: Pick<AppState, 'settings'>, def: TableDef, when: When): Period | TableError {
  const p = resolvePeriod(s, def.period, when);
  if (!p.ok || !def.day || def.row.by === 'day') return p;
  return p.from <= def.day && def.day <= p.to ? { ...p, ref: def.day } : p;
}
