// Changes of a «Πίνακας ατόμων»: each one gives a definition the engine accepts when the one before was.
//
// Purpose: pure functions `Def -> Def`: the source, the conditions and the groups of conditions (Ή), the columns, the group
//   field, the order and the bar.
// Does NOT: ask the worker or draw anything.
// Owner layer: renderer/pages/analyses. Why: a column that leaves must also leave the order, the bar and the group, or the
//   next table would name a column that is not there.
// Covering test: test/analyses-people.test.ts.
import type { DayRange, Filter } from '../../../../core/analytics/types';
import { defaultPeople, NAME_COL, type PeopleCol, type PeopleDef, type PeopleSource } from './peopleDef';

/** The most columns after the name (a table wider than this does not fit a page). */
export const MAX_PEOPLE_COLS = 12;
/** The most groups of conditions (Ή). */
export const MAX_OR_GROUPS = 6;

/** Soldiers or cadre: everything starts again for the new source (its columns and groups), the days stay. */
export const withPeopleSource = (d: PeopleDef, source: PeopleSource): PeopleDef =>
  source === d.source ? d : defaultPeople(source, d.range);
export const withPeopleRange = (d: PeopleDef, range: DayRange): PeopleDef => ({ ...d, range });
/** Condition `f` in group `g`; an older condition on the same field of that group goes. */
export const addCond = (d: PeopleDef, g: number, f: Filter): PeopleDef => ({
  ...d,
  groups: d.groups.map((x, k) => (k === g ? [...x.filter((y) => y.field !== f.field), f] : x)),
});
/** Without condition `i` of group `g`. */
export const dropCond = (d: PeopleDef, g: number, i: number): PeopleDef => ({
  ...d,
  groups: d.groups.map((x, k) => (k === g ? x.filter((_, j) => j !== i) : x)),
});
/** A new, empty group of conditions «Ή» (the last one stays empty until a condition is put in). */
export const addGroup = (d: PeopleDef): PeopleDef =>
  d.groups.length >= MAX_OR_GROUPS ? d : { ...d, groups: [...d.groups, []] };
/** Without group `g` (the first group can stay empty but never goes). */
export const dropGroup = (d: PeopleDef, g: number): PeopleDef =>
  g === 0 ? d : { ...d, groups: d.groups.filter((_, k) => k !== g) };
/** The table with every person of the source again (`only` taken out). */
export const dropOnly = ({ only: _drop, ...rest }: PeopleDef): PeopleDef => rest;
/** Column `c` at the end; the same column twice is refused, and so is a thirteenth. */
export const addCol = (d: PeopleDef, c: PeopleCol): PeopleDef =>
  d.cols.some((x) => x.id === c.id) || d.cols.length >= MAX_PEOPLE_COLS ? d : { ...d, cols: [...d.cols, c] };
/** Without column `id`; the order, the bar and the group that used it go too. */
export function dropCol(d: PeopleDef, id: string): PeopleDef {
  const cols = d.cols.filter((c) => c.id !== id);
  const order = d.order && d.order.col === id ? null : d.order;
  return { ...d, cols, order, bar: d.bar === id ? null : d.bar };
}
export const withGroupBy = (d: PeopleDef, field: string | null): PeopleDef => ({ ...d, groupBy: field });
/** The order: a column and a direction; an id that is not a column (and not the name) is ignored. */
export function withOrder(d: PeopleDef, col: string | null, dir: 'asc' | 'desc'): PeopleDef {
  if (col === null) return { ...d, order: null };
  return col === NAME_COL || d.cols.some((c) => c.id === col) ? { ...d, order: { col, dir } } : d;
}
/** The bar inside the cells of number column `id` (null = none); a person field has no bar. */
export function withBar(d: PeopleDef, id: string | null): PeopleDef {
  const col = d.cols.find((c) => c.id === id);
  return id === null || (col && col.kind !== 'field') ? { ...d, bar: id } : d;
}
