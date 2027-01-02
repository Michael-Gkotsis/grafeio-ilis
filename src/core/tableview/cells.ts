// The value of one column for one row, a group or everybody.
//
// Purpose: `dayCell`, `membersCell`, `personCell`, `colDefs` (the columns a table asks for).
// Does NOT: lay out the rows (run.ts).
// Owner layer: core/tableview (pure).
// Why: a total is always counted on the whole set of people, never added from the rows.
// Covering test: test/tableview-run.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { colById } from './catalogue';
import type { Ctx } from './ctx';
import type { ColDef } from './colDef';
import { blindAmong, blindOn, valueOn } from './countPeople';
import { combineDays } from './overDays';
import type { CellV, RowSpec, TableDef, TableError } from './types';

/** The columns of the table, or the error for one that does not exist. */
export function colDefs(s: AppState, def: TableDef): ColDef[] | TableError {
  const out: ColDef[] = [];
  for (const id of def.cols) {
    const c = colById(s, id);
    if (!c) return { ok: false, error: 'Δεν υπάρχει η στήλη «' + id + '»' };
    out.push(c);
  }
  return out;
}

const count = (set: Set<number>, members: Person[]) => members.reduce((n, p) => n + (set.has(p.id) ? 1 : 0), 0);

/** A day number for the day `d`: the count of the set, or the plain number. */
export function dayCell(c: Ctx, col: ColDef, d: ISODate): CellV {
  if (!col.day || !col.rows.includes('day') || (col.noCut && c.pass)) return null;
  if (blindOn(c, col.id, d)) return null;
  const v = valueOn(c, col, d);
  if ('set' in v) return c.count(v.set, d);
  return c.pass ? null : v.num;
}

/** The number of a day column among `members` on the day `d`. */
function membersDay(c: Ctx, col: ColDef, members: Person[], kind: 'group' | 'office' | 'total', d: ISODate): CellV {
  const v = valueOn(c, col, d);
  if ('set' in v) {
    if (col.noCut) return v.set.size;
    // the office line is the whole set of the day, as the row of the day: also a man who leaves or has not arrived
    if (kind === 'office') return c.count(v.set, d);
    const on = c.daysOf(col.id) ? c.pass?.on(d) : null;
    return on
      ? count(
          v.set,
          members.filter((p) => on.has(p.id)),
        )
      : count(v.set, members);
  }
  return kind === 'group' || c.pass ? null : v.num;
}

/**
 * True when a line speaks for the whole office: the line of an office, and «Σύνολο» of a table of offices that left
 * nobody out. Its day numbers and lists hold every soldier of the day's set, also one outside the strength.
 */
export const wholeOffice = (c: Ctx, by: RowSpec['by'], kind: string, members: Person[] | null): boolean =>
  kind === 'office' || (kind === 'total' && by === 'office' && members === c.base);

/**
 * The number of a group, of the whole office, or of the «Σύνολο» line. A day number counts the set of the reference day
 * among the members; a plain number cannot be split. A period number is counted on the members.
 * @param kind - `group` (a group row), `office` or `total` (everybody)
 */
export function membersCell(c: Ctx, col: ColDef, members: Person[], kind: 'group' | 'office' | 'total'): CellV {
  const row: RowSpec['by'] = kind === 'group' ? 'group' : 'office';
  if (!col.rows.includes(row) && !(kind === 'total' && col.total !== 'none')) return null;
  if ((col.noCut && c.pass) || (c.counted && blindAmong(col.id, members))) return null;
  if (col.day) {
    const days = c.daysOf(col.id);
    if (days)
      return combineDays(
        days.map((d) => membersDay(c, col, members, kind, d)),
        col.overDays ?? 'mean',
      );
    return membersDay(c, col, members, kind, c.period.ref);
  }
  if (col.total === 'none' || !col.agg) return null;
  return col.agg(c, members);
}

/** The value of a column for one soldier. */
export const personCell = (c: Ctx, col: ColDef, p: Person): CellV =>
  col.per && col.rows.includes('person') ? col.per(c, p) : null;
