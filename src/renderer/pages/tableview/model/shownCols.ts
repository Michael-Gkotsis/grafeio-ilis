// What the tables page shows of the functions the user closed («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `colFn` / `colShown` / `homed` (a column), `skipKinds` (records), `rowShown` / `thingShown` (the lines), `defShown` (a table without its
//   closed columns), `viewShown` (a view), `withClosed` (saving keeps what is closed) and `hidesPart`.
// Does NOT: change the engine, a stored view by itself, or an Excel or Word output.
// Owner layer: renderer/pages/tableview (pure).
// Why: every column belongs to one function, and no component of the page decides by itself
//   (@decision Michael 23/12, «κλειστές λειτουργίες»).
// Covering test: test/closed-tables.test.ts.
import {
  colsIn,
  isOwnId,
  MAX_COLS,
  type ColDef,
  type RowSpec,
  type TableDef,
  type ThingKey,
  type When,
} from '../../../../core/tableview';
import { withoutCols } from '../../../../core/tableview/fitDef';
import { baseColOf } from '../../../../core/tableview/percent/read';
import type { Settings } from '../../../../core/model/settings';
import { END_KINDS } from '../../../../core/ends/endDays';
import { idShown } from '../../../shared/lib/colFn';
import { fnShown, sideShown, STATUS_FNS, type Fn } from '../../../shared/lib/functions';
import { endKindsShown } from '../../../shared/lib/openSide';

type Hide = Pick<Settings, 'hide'>;

export { colFn, colShown, idShown, type ColFn } from '../../../shared/lib/colFn';

/** The heading of a column: «Αιτήσεις» stands under «Άδειες» only while the leaves are open. */
export const homed = <C extends Pick<ColDef, 'id' | 'section'>>(st: Hide, col: C): C =>
  (col.id === 'pd.req' || col.id === 'pd.reqok') && !fnShown(st, 'records.leave')
    ? { ...col, section: 'Αιτήσεις' }
    : col;

/** The groups of «Κατάσταση» by the function that lists them. */
const KINDS: readonly (readonly [Fn, readonly string[]])[] = [
  ['records.med', ['Ιατρικό', 'Άλλη απουσία']],
  ['records.leave', ['Άδεια']],
  ['records.pun', ['Ποινή']],
  ['records.kin', ['Κίνηση']],
  ['records.req', ['Αίτηση']],
];

/** The status pages that list a kind of cadre absence. */
const CADRE_PAGES = ['med', 'pun', 'leave', 'kin'] as const;

/** The words of the records of «Λήξη», «Απουσία στελέχους» and «Σημείωση» that a closed function or side leaves out. */
function partWords(st: Hide): string[] {
  const shown = new Set(endKindsShown(st, END_KINDS));
  const pages = CADRE_PAGES.filter((page) => !fnShown(st, ('records.' + page) as Fn, 'c'));
  return [
    ...END_KINDS.filter((k) => !shown.has(k)).map((k) => 'end:' + k),
    ...pages.flatMap((page) => ['end:cadre:' + page, 'cabs:' + page]),
    ...(fnShown(st, 'cadre.duty', 'c') ? [] : ['cabs:noduty']),
    ...(fnShown(st, 'weapons', 'p') ? [] : ['aev:weapon', 'aev:material']),
    ...(fnShown(st, 'vehicles') ? [] : ['aev:vehicle']),
    ...(['p', 'c'] as const).filter((side) => !sideShown(st, side)).map((side) => 'side:' + side),
  ];
}

/** The records a table of things leaves out, for `When.skip`; `{}` when nothing is closed. */
export function skipKinds(st: Hide): Pick<When, 'skip'> {
  const kinds = KINDS.flatMap(([fn, words]) => (fnShown(st, fn, 'p') ? [] : words));
  const skip = [...kinds, ...partWords(st)];
  return skip.length ? { skip } : {};
}

/** A table of one kind of thing may show. */
export function thingShown(st: Hide, of: ThingKey): boolean {
  if (of === 'status') return sideShown(st, 'p') && STATUS_FNS.some((f) => fnShown(st, f, 'p'));
  // why: the history lines are of two pages; one of them is enough
  if (of === 'aev') return fnShown(st, 'weapons') || fnShown(st, 'vehicles');
  const FN: Record<Exclude<ThingKey, 'status' | 'aev'>, Fn> = {
    cadre: 'cadre',
    seat: 'guard',
    weapon: 'weapons',
    wmove: 'weapons.moves',
    out: 'outs',
    vehicle: 'vehicles',
    material: 'weapons',
    req: 'records.req',
    smove: 'records.kin',
    end: 'ends',
    note: 'notes',
    cabs: 'cadre',
    cduty: 'cadre.duty',
    cmeas: 'cadre.measures',
  };
  // why: requests and moves are of soldiers only
  return fnShown(st, FN[of]) && (of !== 'req' && of !== 'smove' ? true : sideShown(st, 'p'));
}

/** Lines of this kind may show: soldiers and their groups need the soldiers; days and offices follow their columns. */
export function rowShown(st: Hide, row: RowSpec): boolean {
  if (row.by === 'thing') return thingShown(st, row.of);
  return row.by === 'day' || row.by === 'office' || sideShown(st, 'p');
}

/** A shown column of `def` is open; an own column is open when every column of its formula is. */
function openIn(st: Hide, def: TableDef): (id: string) => boolean {
  const own = new Map((def.own ?? []).map((col) => [col.id, col]));
  return (id) => {
    if (!isOwnId(id)) return idShown(st, id);
    const col = own.get(id);
    return !col || colsIn(col.f).every((term) => idShown(st, term));
  };
}

const underOf = (row: RowSpec): string | undefined => (row.by === 'thing' ? row.under : undefined);

const namedIds = (def: TableDef): string[] =>
  [
    ...def.cols,
    def.sort?.col,
    def.then?.col,
    underOf(def.row),
    ...(def.bars ?? []),
    ...Object.values(def.pct ?? {}).map(baseColOf),
  ].filter((id): id is string => !!id);

/** `def` without its closed columns, sorts, bars and own columns; the same object when nothing is closed. */
export function defShown(st: Hide, def: TableDef): TableDef {
  const open = openIn(st, def);
  const closed = new Set(namedIds(def).filter((id) => !open(id)));
  if (!closed.size) return def;
  const cut = withoutCols(def, closed, (id) => !closed.has(id));
  if (!def.own) return cut;
  const own = def.own.filter((col) => open(col.id));
  const { own: _own, ...rest } = cut;
  return own.length ? { ...rest, own } : rest;
}

const SOLDIER_CMP: readonly string[] = ['group', 'room', 'platoon', 'esso', 'person'];

/** A view shows: its lines are open, no filter or comparison reads a closed thing, and a column is left. */
export function viewShown(st: Hide, view: { def: TableDef }): boolean {
  const { def } = view;
  if (!rowShown(st, def.row)) return false;
  if ([...(def.who ?? []), ...(def.rows ?? [])].flat().some((cond) => !idShown(st, cond.f))) return false;
  if (def.cmp && SOLDIER_CMP.includes(def.cmp.by) && !sideShown(st, 'p')) return false;
  return !def.cols.length || defShown(st, def).cols.length > 0;
}

/** The closed columns of `stored`, each after the column that stood before it, else first. */
function mergedCols(stored: readonly string[], next: readonly string[], closed: ReadonlySet<string>): string[] {
  return stored.reduce<string[]>(
    (cols, id, at) => {
      if (!closed.has(id) || cols.includes(id) || cols.length >= MAX_COLS) return cols;
      const before = stored
        .slice(0, at)
        .reverse()
        .find((x) => cols.includes(x));
      const to = before === undefined ? 0 : cols.indexOf(before) + 1;
      return [...cols.slice(0, to), id, ...cols.slice(to)];
    },
    [...next],
  );
}

/** The sort of `stored` back, when its column is closed and the user chose no other one. */
function sortBack(stored: TableDef, next: TableDef, open: (id: string) => boolean): Partial<TableDef> {
  const { sort, then } = stored;
  if (sort && !open(sort.col) && (!next.sort || next.sort.col === then?.col)) {
    return { sort, ...(then && { then }) };
  }
  if (then && !open(then.col) && !next.then && next.sort && next.sort.col === sort?.col) {
    return { then };
  }
  return {};
}

/** The percentages and the time split of `stored` back, for a closed column or one of a closed column. */
function cutsBack(stored: TableDef, next: TableDef, closed: ReadonlySet<string>): Partial<TableDef> {
  const lost = Object.entries(stored.pct ?? {}).filter(
    ([id, spec]) =>
      !next.pct?.[id] && (closed.has(id) || (next.cols.includes(id) && closed.has(baseColOf(spec) ?? ''))),
  );
  return {
    ...(lost.length && { pct: { ...next.pct, ...Object.fromEntries(lost) } }),
    ...(!next.split && stored.split && closed.has(stored.split.col) && { split: stored.split }),
  };
}

/**
 * The table to write over a stored view: `next` (made from what the page shows) with the closed parts of `stored` back
 * at their place. A table whose lines are now another thing keeps only `next`.
 */
export function withClosed(st: Hide, stored: TableDef, next: TableDef): TableDef {
  const open = openIn(st, stored);
  const closed = new Set(namedIds(stored).filter((id) => !open(id)));
  const [was, is] = [stored.row, next.row];
  if (!closed.size || was.by !== is.by || (was.by === 'thing' && is.by === 'thing' && was.of !== is.of)) return next;
  const own = [...(next.own ?? []), ...(stored.own ?? []).filter((col) => closed.has(col.id))];
  const bars = [...(next.bars ?? []), ...(stored.bars ?? []).filter((id) => closed.has(id))];
  const under = underOf(was);
  return {
    ...next,
    ...(under !== undefined && closed.has(under) && !underOf(is) && { row: was }),
    cols: mergedCols(stored.cols, next.cols, closed),
    ...sortBack(stored, next, open),
    ...cutsBack(stored, next, closed),
    ...(own.length && { own }),
    ...(bars.length && { bars }),
  };
}
