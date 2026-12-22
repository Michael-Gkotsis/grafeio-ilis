// The changes the user makes to the table of the page: each takes a definition and gives a new one.
//
// Purpose: rows, columns, closing lines, sorting, filters, hidden rows, the reference day; `sameTable` = is it still
//   the ready view.
// Does NOT: keep state (model/useSetup.ts), ask for the table or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: a changed definition must stay one that `readDef` accepts and `runTable` runs, so the rules live in one place.
// Covering test: test/tableview-edit.test.ts.
import {
  colById,
  catalogueOf,
  MAX_COLS,
  type ColDef,
  type Cond,
  type EndKey,
  type GroupKey,
  type RowSpec,
  type TableDef,
} from '../../../../core/tableview';
import { defaultEnds } from '../../../../core/tableview/ends';
import { roomsOn } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../shared/domain';

/** The most groups of conditions and conditions in one group (`readDef` refuses more). */
export const MAX_GROUPS = 8;
export const MAX_CONDS = 8;
export const MAX_HIDDEN = 500;

/** A table of days closes with the mean and the largest number only, like the ready views (views.ts). */
export const DAY_ENDS: EndKey[] = ['mean', 'max'];
const END_ORDER: EndKey[] = ['total', 'mean', 'max', 'min'];

/** The columns a row kind starts with when none of the old ones fits it. */
const START: Record<RowSpec['by'], string[]> = {
  day: ['str.present', 'str.away', 'duty.men'],
  person: ['f.rank', 'f.room', 'pd.duty'],
  group: ['pd.men', 'str.present', 'str.away'],
  office: ['str.total', 'str.present', 'str.away'],
};

/** The group a table of groups starts with. */
export const firstGroup = (s: AppState): GroupKey => (roomsOn(s.settings) ? 'room' : 'rank');

/**
 * The columns that can be shown for a row kind. `allOffices` leaves out the columns of one office only, which the
 * table of «Όλη η Μονάδα» cannot show.
 */
export const offered = (s: AppState, by: RowSpec['by'], allOffices: boolean): ColDef[] =>
  catalogueOf(s).filter((c) => c.rows.includes(by) && !(allOffices && c.local));

const fits = (s: AppState, id: string, by: RowSpec['by']): boolean => !!colById(s, id)?.rows.includes(by);

/** The columns of `def` after its rows become `by`: the ones that still fit, else a small start set. */
function colsFor(s: AppState, cols: string[], by: RowSpec['by']): string[] {
  const kept = cols.filter((id) => fits(s, id, by));
  return kept.length ? kept : START[by].filter((id) => fits(s, id, by));
}

/** Keeps the sort and second sort only for columns that are shown; a lost first sort lets the second take its place. */
function withSorts(def: TableDef): TableDef {
  const { sort: first, then: second, ...rest } = def;
  const shown = (x: TableDef['sort']) => (x && def.cols.includes(x.col) ? x : undefined);
  const sort = shown(first) ?? shown(second);
  const then = sort && shown(second)?.col !== sort.col ? shown(second) : undefined;
  return { ...rest, ...(sort ? { sort } : {}), ...(then ? { then } : {}) };
}

/** A copy of `def` without the fields that are empty. */
function tidy(def: TableDef): TableDef {
  const out = { ...def };
  if (out.who && !out.who.length) delete out.who;
  if (out.rows && !out.rows.length) delete out.rows;
  if (out.hide && !out.hide.length) delete out.hide;
  if (out.bars && !out.bars.length) delete out.bars;
  return out;
}

const withCols = (def: TableDef, cols: string[]): TableDef =>
  tidy(withSorts({ ...def, cols, ...(def.bars ? { bars: def.bars.filter((b) => cols.includes(b)) } : {}) }));

const sameRowKind = (a: RowSpec, b: RowSpec): boolean =>
  a.by === b.by && (a.by !== 'group' || (b.by === 'group' && a.key === b.key));

/** The closing lines after the rows change from `from` to `to`; undefined = the engine's own. */
function endsAfter(ends: EndKey[] | undefined, from: RowSpec, to: RowSpec): EndKey[] | undefined {
  if (to.by === 'day') return from.by === 'day' ? ends : DAY_ENDS;
  if (from.by === 'day' && ends && ends.join() === DAY_ENDS.join()) return undefined;
  return ends;
}

/** The `rows` conditions that still have a column of the new row kind (soldier rows have none). */
function rowsAfter(s: AppState, rows: Cond[][] | undefined, by: RowSpec['by']): Cond[][] | undefined {
  if (by === 'person') return undefined;
  return rows?.map((g) => g.filter((c) => fits(s, c.f, by))).filter((g) => g.length);
}

/**
 * Changes what a row is.
 * @param back - the columns of the ready view when the user has not changed the columns by hand and goes back to
 *   its row kind: they come back exactly
 */
export function setRow(s: AppState, def: TableDef, row: RowSpec, back?: string[]): TableDef {
  if (sameRowKind(def.row, row)) return { ...def, row };
  const same = def.row.by === row.by;
  const cols = back ?? (same ? def.cols : colsFor(s, def.cols, row.by));
  const { turned, day, hide, ends: oldEnds, rows: oldRows, ...rest } = def;
  const ends = endsAfter(oldEnds, def.row, row);
  const rows = rowsAfter(s, oldRows, row.by);
  return withCols(
    {
      ...rest,
      row,
      ...(ends ? { ends } : {}),
      ...(rows ? { rows } : {}),
      // the key of a hidden soldier stays good when only the group lines above him change
      ...(hide && same && row.by === 'person' ? { hide } : {}),
      ...(day && row.by !== 'day' ? { day } : {}),
      ...(turned && (row.by === 'group' || row.by === 'office') ? { turned } : {}),
    },
    cols,
  );
}

/** Where a new column goes: after `after`, else after the last shown column of its section, else at the end. */
function placeFor(s: AppState, cols: string[], id: string, after?: string): number {
  if (after !== undefined && cols.includes(after)) return cols.indexOf(after) + 1;
  const section = colById(s, id)?.section;
  const last = cols.reduce((at, c, i) => (colById(s, c)?.section === section ? i : at), -1);
  return last < 0 ? cols.length : last + 1;
}

/** Adds a column; nothing changes when it is there, does not fit the rows, or the table is full. */
export function addCol(s: AppState, def: TableDef, id: string, after?: string): TableDef {
  if (def.cols.includes(id) || def.cols.length >= MAX_COLS || !fits(s, id, def.row.by)) return def;
  const at = placeFor(s, def.cols, id, after);
  return { ...def, cols: [...def.cols.slice(0, at), id, ...def.cols.slice(at)] };
}

/** Takes a column out; the last one stays. */
export function dropCol(def: TableDef, id: string): TableDef {
  if (def.cols.length <= 1 || !def.cols.includes(id)) return def;
  return withCols(
    def,
    def.cols.filter((c) => c !== id),
  );
}

/** Moves a column one place left (-1) or right (1). */
export function moveCol(def: TableDef, id: string, by: -1 | 1): TableDef {
  const at = def.cols.indexOf(id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= def.cols.length) return def;
  const cols = [...def.cols];
  cols[at] = cols[to];
  cols[to] = id;
  return { ...def, cols };
}

/** The columns of a family («Μία στήλη για κάθε …») that fit the rows. */
const familyCols = (s: AppState, def: TableDef, family: string, allOffices: boolean): string[] =>
  offered(s, def.row.by, allOffices)
    .filter((c) => c.family?.id === family)
    .map((c) => c.id);

/** Adds every column of a family, up to the most columns of a table. */
export const addFamily = (s: AppState, def: TableDef, family: string, allOffices = false): TableDef =>
  familyCols(s, def, family, allOffices).reduce((d, id) => addCol(s, d, id), def);

/** Takes every column of a family out; the last column of the table stays. */
export const dropFamily = (s: AppState, def: TableDef, family: string): TableDef =>
  familyCols(s, def, family, false).reduce(dropCol, def);

/** The closing lines. Days have no «Σύνολο»: a number of a day is never added over days. */
export function setEnds(def: TableDef, ends: EndKey[]): TableDef {
  const kept = END_ORDER.filter((e) => ends.includes(e) && !(e === 'total' && def.row.by === 'day'));
  return { ...def, ends: kept };
}

/** The first sort; undefined = the order of the rows themselves (and no second sort). */
export function setSort(def: TableDef, sort: TableDef['sort']): TableDef {
  const { sort: _old, then, ...rest } = def;
  if (!sort || !def.cols.includes(sort.col)) return rest;
  return { ...rest, sort, ...(then && then.col !== sort.col ? { then } : {}) };
}

/** The second sort, for ties of the first; it needs a first sort on another column. */
export function setThen(def: TableDef, then: TableDef['then']): TableDef {
  const { then: _old, ...rest } = def;
  const ok = then && def.sort && then.col !== def.sort.col && def.cols.includes(then.col);
  return ok ? { ...rest, then } : rest;
}

/** Draws a column with a bar or not. */
export function setBar(def: TableDef, id: string, on: boolean): TableDef {
  const others = (def.bars ?? []).filter((b) => b !== id);
  return tidy({ ...def, bars: on && def.cols.includes(id) ? [...others, id] : others });
}

/** Draws the rows as columns: only a table of groups or offices can. */
export function setTurned(def: TableDef, on: boolean): TableDef {
  const { turned: _old, ...rest } = def;
  return on && (def.row.by === 'group' || def.row.by === 'office') ? { ...rest, turned: true } : rest;
}

/** A condition the engine can read: a list of values is not empty. */
const whole = (c: Cond): boolean => !((c.op === 'is' || c.op === 'not') && !c.v.length);

const cleanGroups = (groups: Cond[][]): Cond[][] =>
  groups
    .map((g) => g.filter(whole).slice(0, MAX_CONDS))
    .filter((g) => g.length)
    .slice(0, MAX_GROUPS);

/** Which soldiers count: groups joined with «ή», the conditions of one group with «και». */
export const setWho = (def: TableDef, who: Cond[][]): TableDef => tidy({ ...def, who: cleanGroups(who) });

/** Which rows stay, by their numbers; a table of soldiers has none. */
export const setRows = (def: TableDef, rows: Cond[][]): TableDef =>
  tidy({ ...def, rows: def.row.by === 'person' ? [] : cleanGroups(rows) });

/** Hides rows by hand; nothing changes when the table cannot keep them all hidden. */
export const hideRows = (def: TableDef, keys: string[]): TableDef => {
  const hide = def.hide ?? [];
  const more = keys.filter((k) => !hide.includes(k));
  return !more.length || hide.length + more.length > MAX_HIDDEN ? def : { ...def, hide: [...hide, ...more] };
};

/** Hides one row by hand. */
export const hideRow = (def: TableDef, key: string): TableDef => hideRows(def, [key]);

/** Why `n` more rows cannot be hidden, else undefined. */
export const hideOff = (def: TableDef, n: number): string | undefined =>
  (def.hide?.length ?? 0) + n > MAX_HIDDEN
    ? 'Ως ' + MAX_HIDDEN + ' γραμμές μπορούν να κρυφτούν με το χέρι'
    : undefined;

/** Brings back every row hidden by hand. */
export const showAll = (def: TableDef): TableDef => tidy({ ...def, hide: [] });

/** The reference day of the numbers of one day; a table of days has none. */
export function setDay(def: TableDef, day: string | undefined): TableDef {
  const { day: _old, ...rest } = def;
  return day && def.row.by !== 'day' ? { ...rest, day } : rest;
}

/** A form of a definition in which two tables that show the same are the same text. */
const normal = (def: TableDef): string =>
  JSON.stringify([
    def.row,
    def.cols,
    def.period,
    def.sort ?? null,
    def.sort ? (def.then ?? null) : null,
    END_ORDER.filter((e) => defaultEnds(def).includes(e)),
    !!def.turned,
    def.who ?? null,
    def.rows ?? null,
    [...(def.hide ?? [])].sort(),
    [...(def.bars ?? [])].sort(),
    def.day ?? null,
  ]);

/** Do two definitions make the same table? A change that is taken back by hand is no change. */
export const sameTable = (a: TableDef, b: TableDef): boolean => normal(a) === normal(b);
