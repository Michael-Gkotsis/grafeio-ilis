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
  fitsRow,
  isOwnId,
  MAX_COLS,
  ownText,
  START_COLS,
  textsOf,
  thingSplits,
  thingCol,
  thingCols,
  type ColDef,
  type Cond,
  type EndKey,
  type LineGroup,
  type RowSpec,
  type TableDef,
} from '../../../../core/tableview';
import { defaultEnds } from '../../../../core/tableview/ends';
import { roomsOn } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../shared/domain';
import { colShown, homed, idShown } from './shownCols';

/** The most groups of conditions and conditions in one group (`readDef` refuses more). */
export const MAX_GROUPS = 8;
export const MAX_CONDS = 8;
export const MAX_HIDDEN = 500;

/** A table of days closes with the mean and the largest number only, like the ready views (views.ts). */
export const DAY_ENDS: EndKey[] = ['mean', 'max'];
const END_ORDER: EndKey[] = ['total', 'mean', 'max', 'min'];

/** What says which columns a table has: its rows (a thing has its own list) and its own columns. */
export type Cols = Pick<TableDef, 'row' | 'own'>;

/** The column `id` of the table: from the catalogue, or one the user made (`def.own`). */
export function colOf(s: AppState, def: Cols, id: string): ColDef | undefined {
  if (!isOwnId(id)) return def.row.by === 'thing' ? thingCol(s, id) : colById(s, id);
  const own = def.own?.find((c) => c.id === id);
  // why the cast: an own column has no way to count of its own, only words and shape
  return own && (ownText(own, textsOf(s, def as TableDef)) as ColDef);
}

/** A row kind, or its plain name for the kinds with nothing more to say. */
type RowAt = RowSpec | Exclude<RowSpec['by'], 'thing'>;
const rowAt = (at: RowAt): RowSpec => (typeof at === 'string' ? ({ by: at } as RowSpec) : at);

/** The columns a row kind starts with when none of the old ones fits it (a thing has `START_COLS`). */
const START: Record<Exclude<RowSpec['by'], 'thing'>, string[]> = {
  day: ['str.present', 'str.away', 'duty.men'],
  person: ['f.rank', 'f.room', 'pd.duty'],
  group: ['pd.men', 'str.present', 'str.away'],
  office: ['str.total', 'str.present', 'str.away'],
};

/** The group a table of groups starts with. */
export const firstGroup = (s: AppState): LineGroup => (roomsOn(s.settings) ? 'room' : 'rank');

/**
 * The columns that can be shown for a row kind. `allOffices` leaves out the columns of one office only, which the
 * table of «Όλη η Μονάδα» cannot show.
 */
export const offered = (s: AppState, at: RowAt, allOffices: boolean, groups = false): ColDef[] => {
  const row = rowAt(at);
  const all: ColDef[] = row.by === 'thing' ? thingCols(s, row.of) : catalogueOf(s);
  return all
    .filter(
      (c) =>
        (fitsRow(c, row) || (groups && fitsRow(c, ANY_GROUP))) && !(allOffices && c.local) && colShown(s.settings, c),
    )
    .map((c) => homed(s.settings, c));
};

const ANY_GROUP: RowSpec = { by: 'group', key: 'room' };
/** A comparison of periods has everybody of a period in one line, so it takes the columns of a group too. */
const groupsToo = (def: Pick<TableDef, 'cmp'>): boolean => def.cmp?.by === 'period';

/** `offered` for the table `def`. */
export const offeredFor = (s: AppState, def: TableDef, allOffices: boolean): ColDef[] =>
  offered(s, def.row, allOffices, groupsToo(def));

/** True when the column `id` can stand in the table `def`. */
export const fitsCol = (s: AppState, def: TableDef, id: string): boolean =>
  fits(s, id, def.row, def.own, groupsToo(def));

const fits = (s: AppState, id: string, row: RowSpec, own?: TableDef['own'], groups = false): boolean => {
  const col = colOf(s, { row, own }, id);
  return !!col && (fitsRow(col, row) || (groups && fitsRow(col, ANY_GROUP)));
};

/** The columns of `def` after its rows become `row`: the ones that still fit, else a small start set. */
function colsFor(s: AppState, cols: string[], row: RowSpec, own: TableDef['own']): string[] {
  const kept = cols.filter((id) => fits(s, id, row, own));
  const start = row.by === 'thing' ? START_COLS[row.of] : START[row.by];
  if (kept.length) return kept;
  const open = start.filter((id) => idShown(s.settings, id) && fits(s, id, row));
  // why the fallback: every start column may be of a closed function
  return open.length
    ? open
    : offered(s, row, false)
        .slice(0, 3)
        .map((c) => c.id);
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
  if (out.pct && !Object.keys(out.pct).length) delete out.pct;
  return out;
}

const pctOf = (def: TableDef, cols: string[]): Pick<TableDef, 'pct'> =>
  def.pct ? { pct: Object.fromEntries(Object.entries(def.pct).filter(([id]) => cols.includes(id))) } : {};

const withCols = (def: TableDef, cols: string[]): TableDef =>
  tidy(
    withSorts({
      ...def,
      cols,
      ...(def.bars ? { bars: def.bars.filter((b) => cols.includes(b)) } : {}),
      ...pctOf(def, cols),
    }),
  );

/** The same kind of thing: a soldier, a day, one kind of record… (the group lines may differ). */
const sameKind = (a: RowSpec, b: RowSpec): boolean =>
  a.by === b.by && (a.by !== 'thing' || (b as typeof a).of === a.of);

/** Rows of another step of time: the names of the old rows (hidden rows, own rows) mean nothing any more. */
function otherStep(def: TableDef, row: RowSpec): TableDef {
  const before = def.row.by === 'day' ? (def.row.step ?? '') : '';
  const after = row.by === 'day' ? (row.step ?? '') : '';
  if (before === after) return { ...def, row };
  const { hide: _hide, ownRows: _own, ...rest } = def;
  return { ...rest, row };
}

const sameRowKind = (a: RowSpec, b: RowSpec): boolean => {
  if (!sameKind(a, b)) return false;
  if (a.by === 'group') return a.key === (b as typeof a).key;
  // group lines only («fold») change what a row is, so the hidden rows change with it
  return a.by !== 'thing' || (a.under === (b as typeof a).under && a.fold === (b as typeof a).fold);
};

/** The closing lines after the rows change from `from` to `to`; undefined = the engine's own. */
function endsAfter(ends: EndKey[] | undefined, from: RowSpec, to: RowSpec): EndKey[] | undefined {
  if (to.by === 'day') return from.by === 'day' ? ends : DAY_ENDS;
  if (from.by === 'day' && ends && ends.join() === DAY_ENDS.join()) return undefined;
  return ends;
}

/** The `rows` conditions that still have a column of the new row kind (soldiers and things have none). */
function rowsAfter(s: AppState, rows: Cond[][] | undefined, row: RowSpec): Cond[][] | undefined {
  if (row.by === 'person' || row.by === 'thing') return undefined;
  return rows?.map((g) => g.filter((c) => fits(s, c.f, row))).filter((g) => g.length);
}

/** The `who` conditions after a change between soldiers and a thing: only those whose column is still there. */
function whoAfter(s: AppState, who: Cond[][] | undefined, from: RowSpec, to: RowSpec): Cond[][] | undefined {
  if (sameKind(from, to) || (from.by !== 'thing' && to.by !== 'thing')) return who;
  return who?.map((g) => g.filter((c) => !!colOf(s, { row: to }, c.f))).filter((g) => g.length);
}

/** A hidden line keeps its key while the lines are the same: soldiers, or the same things not folded into groups. */
function keepsHidden(from: RowSpec, to: RowSpec): boolean {
  if (!sameKind(from, to)) return false;
  if (to.by === 'person') return true;
  return to.by === 'thing' && from.by === 'thing' && !from.fold && !to.fold;
}

/**
 * Changes what a row is.
 * @param back - the columns of the ready view when the user has not changed the columns by hand and goes back to
 *   its row kind: they come back exactly
 */
export function setRow(s: AppState, def: TableDef, row: RowSpec, back?: string[]): TableDef {
  if (sameRowKind(def.row, row)) return otherStep(def, row);
  const same = sameKind(def.row, row);
  const cols = back ?? (same ? def.cols : colsFor(s, def.cols, row, def.own));
  const { turned, day, hide, ownRows, split, ends: oldEnds, rows: oldRows, who: oldWho, ...rest } = def;
  const ends = endsAfter(oldEnds, def.row, row);
  const rows = rowsAfter(s, oldRows, row);
  const who = whoAfter(s, oldWho, def.row, row);
  return withCols(
    {
      ...rest,
      row,
      ...(ends ? { ends } : {}),
      ...(who ? { who } : {}),
      ...(rows ? { rows } : {}),
      // the key of a hidden soldier stays good when only the group lines above him change
      ...(hide && keepsHidden(def.row, row) ? { hide } : {}),
      // an own row names rows by their keys: it goes when the rows become something else
      ...(ownRows && keepsHidden(def.row, row) ? { ownRows } : {}),
      ...(day && row.by !== 'day' ? { day } : {}),
      // the steps of a period are columns only where the engine can make them
      ...(split && row.by !== 'day' && thingSplits(row) ? { split } : {}),
      ...(turned ? { turned } : {}),
    },
    cols,
  );
}

/** Where a new column goes: after `after`, else after the last shown column of its section, else at the end. */
function placeFor(s: AppState, def: TableDef, id: string, after?: string): number {
  const { cols } = def;
  if (after !== undefined && cols.includes(after)) return cols.indexOf(after) + 1;
  const section = colOf(s, def, id)?.section;
  const last = cols.reduce((at, c, i) => (colOf(s, def, c)?.section === section ? i : at), -1);
  return last < 0 ? cols.length : last + 1;
}

/** Adds a column; nothing changes when it is there, does not fit the rows, or the table is full. */
export function addCol(s: AppState, def: TableDef, id: string, after?: string): TableDef {
  if (def.cols.includes(id) || def.cols.length >= MAX_COLS || !fitsCol(s, def, id)) return def;
  const at = placeFor(s, def, id, after);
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
  offeredFor(s, def, allOffices)
    .filter((c) => c.family?.id === family)
    .map((c) => c.id);

/** Adds every column of a family, up to the most columns of a table. */
export const addFamily = (s: AppState, def: TableDef, family: string, allOffices = false): TableDef =>
  familyCols(s, def, family, allOffices).reduce((d, id) => addCol(s, d, id), def);

/** Takes every column of a family out; the last column of the table stays. */
export const dropFamily = (s: AppState, def: TableDef, family: string): TableDef =>
  familyCols(s, def, family, false).reduce(dropCol, def);

const END_LABELS: [EndKey, string][] = [
  ['total', 'Σύνολο'],
  ['mean', 'Μέσος όρος'],
  ['min', 'Μικρότερο'],
  ['max', 'Μεγαλύτερο'],
];

/** The closing lines a table can ask, in the order of the panel; `closed` = this table cannot have it. */
export const endChoices = (def: TableDef): { key: EndKey; label: string; closed: boolean }[] =>
  END_LABELS.map(([key, label]) => ({ key, label, closed: key === 'total' && def.row.by === 'day' }));

/** Ticks or unticks one closing line. */
export function toggleEnd(def: TableDef, key: EndKey, on: boolean): TableDef {
  const now = defaultEnds(def);
  return setEnds(def, on ? [...now, key] : now.filter((k) => k !== key));
}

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

/** Draws the rows as columns and the columns as rows, or back. */
export function setTurned(def: TableDef, on: boolean): TableDef {
  const { turned: _old, ...rest } = def;
  return on ? { ...rest, turned: true } : rest;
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

/** Which rows stay, by their numbers; a table of soldiers or things has none. */
export const setRows = (def: TableDef, rows: Cond[][]): TableDef =>
  tidy({ ...def, rows: def.row.by === 'person' || def.row.by === 'thing' ? [] : cleanGroups(rows) });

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
  (def.hide?.length ?? 0) + n > MAX_HIDDEN ? 'Ως ' + MAX_HIDDEN + ' γραμμές μπορούν να κρυφτούν με το χέρι' : undefined;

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
    Object.entries(def.pct ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)),
    def.day ?? null,
    def.own ?? [],
    def.ownRows ?? [],
    def.cmp ?? null,
    def.split && def.cols.includes(def.split.col) ? def.split : null,
  ]);

/** Do two definitions make the same table? A change that is taken back by hand is no change. */
export const sameTable = (a: TableDef, b: TableDef): boolean => normal(a) === normal(b);
