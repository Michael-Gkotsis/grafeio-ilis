// What «Γράφημα» shows for the table on the screen: one number column, as bars, a line, «Πόσοι έκαναν» or parts.
//
// Purpose: `chartOf(def, answer, grid, cols, pick, viewId)` = a plain model that the screen and the picture of the file draw.
// Does NOT: count anything the engine did not (it only sorts, folds and checks the numbers of the answer) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the chart must say what the table says, so every number is the text of its cell (model/grid.ts).
// Covering test: test/tableview-chart.test.ts.
import { fmtCell, isOwnId, type ColDef, type TableAnswer, type TableDef } from '../../../../core/tableview';
import { foldColumn } from '../../../../core/tableview/ends';
import { dm } from '../../../../core/lib/dates';
import { bucketsOf, countable, countSentence } from './chartCount';
import type { ChartBar, ChartNumber } from './chartNumbers';
import { partsOf, type ChartPart } from './chartParts';
import type { Grid, GCell } from './grid';
import { rowTitle } from './grid';

export type { ChartBar, ChartNumber };

/** What the user chose in the chart; missing = the first that fits. */
export interface ChartPick {
  col?: string;
  /** Soldiers: one bar each or «Πόσοι έκαναν». */
  how?: 'one' | 'count';
  /** Groups and offices: «Σε κομμάτια». */
  split?: boolean;
}

/** A column that can be shown. */
export interface ChartCol {
  id: string;
  name: string;
}

/** One day of the line. */
export interface ChartPoint extends ChartNumber {
  key: string;
  label: string;
  who: string;
  future: boolean;
}

interface Base {
  columns: ChartCol[];
  col: ChartCol;
  /** The sentence under «Δείχνει». */
  means: string;
  dec: 0 | 1 | 2;
  signed: boolean;
  pct: boolean;
  /** The switch beside «Δείχνει», when there is a second way to draw. */
  toggle?: { kind: 'count' | 'parts'; on: boolean };
}

/** What the chart draws. */
export type Chart =
  | { kind: 'none'; why: string; columns: ChartCol[]; col?: ChartCol }
  | (Base & { kind: 'bars'; bars: ChartBar[]; more: number; mean: { value: number; text: string } | null })
  | (Base & { kind: 'line'; points: ChartPoint[]; today: number })
  | (Base & { kind: 'count'; buckets: { label: string; n: number }[] })
  | (Base & { kind: 'parts'; parts: ChartPart[]; rows: (ChartBar & { parts: ChartNumber[] })[] });

/** The most bars drawn. */
export const MAX_BARS = 30;
/** Soldiers above this number open on «Πόσοι έκαναν». */
const COUNT_FROM = MAX_BARS;

/** The column the ready view is best read by, when the table is not sorted by a number. */
const BEST: Record<string, string> = {
  'month-days': 'str.free',
  'month-duty-rooms': 'pd.per',
  'month-duty-people': 'pd.duty',
  'today-rooms': 'str.present',
};

/** The columns that can be drawn: numbers, not words, dates or the yes / no of one record. */
function numberCols(def: TableDef, grid: Grid, cols: ColDef[]): ColDef[] {
  const record = def.row.by === 'thing' && !def.row.fold;
  return cols.filter((c, i) => grid.cols[i]?.numeric && !(record && c.of && c.val === 'set'));
}

function firstCol(def: TableDef, list: ColDef[], viewId: string): ColDef {
  const has = (id?: string) => list.find((c) => c.id === id);
  return has(def.sort?.col) ?? has(BEST[viewId]) ?? list[0];
}

const numberOf = (c: GCell | undefined): ChartNumber => ({
  value: typeof c?.value === 'number' ? c.value : null,
  text: c?.text ?? '—',
  press: !!c?.press,
});

/** A ratio of totals is the mean of a ratio column; the other columns average the rows that are shown. */
function meanOf(def: TableDef, a: TableAnswer, grid: Grid, col: ColDef, values: number[]): number | null {
  if (values.length < 2) return null;
  const at = grid.cols.findIndex((c) => c.id === col.id);
  const own = isOwnId(col.id) ? def.own?.find((o) => o.id === col.id) : undefined;
  const ratio =
    col.total === 'ratio' ||
    (!!own && own.end === 'same' && (own.show === 'pct' || (own.f.t === 'op' && own.f.op === 'div')));
  if (ratio) {
    const total = grid.ends.find((e) => e.key === 'total')?.cells[at]?.value;
    if (typeof total === 'number') return total;
    const [n, d] = a.ratios?.[col.id] ?? [0, 0];
    if (d) return Math.round((n / d) * 10 ** Math.max(col.dec, 1)) / 10 ** Math.max(col.dec, 1);
  }
  const v = foldColumn(values, 'mean', col.dec === 2 ? 2 : 1);
  return typeof v === 'number' ? v : null;
}

/** The soldier's short name («ΑΝΤΩΝΙΟΥ Θ.»), else the row name. */
function barsOf(a: TableAnswer, grid: Grid, at: number): ChartBar[] {
  const short = new Map(a.rows.map((r) => [r.key, r.short]));
  return grid.rows
    .filter((r) => !r.group || !r.count)
    .map((r) => ({
      key: r.key,
      label: short.get(r.key) ?? r.label,
      who: rowTitle(grid, r.key),
      ...numberOf(r.cells[at]),
    }));
}

/** The largest first; rows with no number go last and keep the order of the table. */
const sorted = (bars: ChartBar[]): ChartBar[] => [
  ...bars.filter((b) => b.value !== null).sort((x, y) => y.value! - x.value!),
  ...bars.filter((b) => b.value === null),
];

function lineOf(base: Base, grid: Grid, at: number): Chart {
  const all = grid.rows.map((r) => ({
    key: r.key,
    label: dm(r.key),
    who: rowTitle(grid, r.key),
    future: !!r.future,
    today: r.tag === 'today',
    ...numberOf(r.cells[at]),
  }));
  const last = all.reduce((n, p, i) => (p.value === null ? n : i), -1);
  if (last < 0) return nothing(base, emptyColumn(base.col.name));
  const points = all.slice(0, last + 1);
  return { ...base, kind: 'line', points, today: points.findIndex((p) => p.today) };
}

const emptyColumn = (name: string): string => 'Η στήλη «' + name + '» δεν έχει αριθμούς σε αυτόν τον πίνακα.';
const nothing = (base: { columns: ChartCol[]; col: ChartCol }, why: string): Chart => ({
  kind: 'none',
  why,
  columns: base.columns,
  col: base.col,
});

/** Bars, parts or «Πόσοι έκαναν» (rows that are not days). */
function groupsOf(def: TableDef, a: TableAnswer, grid: Grid, base: Base, col: ColDef, pick: ChartPick): Chart {
  const at = grid.cols.findIndex((c) => c.id === col.id);
  const bars = barsOf(a, grid, at);
  if (!bars.length) return nothing(base, 'Ο πίνακας δεν έχει γραμμές.');
  const values = bars.flatMap((b) => (b.value === null ? [] : [b.value]));
  if (!values.length) return nothing(base, emptyColumn(col.name));
  if (def.row.by === 'person' && !def.cmp && countable(col, values)) {
    const on = (pick.how ?? (values.length > COUNT_FROM ? 'count' : 'one')) === 'count';
    const toggle = { kind: 'count' as const, on };
    if (on) return { ...base, toggle, kind: 'count', means: countSentence(col), buckets: bucketsOf(values) };
    return barChart({ ...base, toggle }, def, a, grid, col, bars, values);
  }
  const split = def.row.by === 'group' || def.row.by === 'office' ? partsOf(def, grid, col.id, bars) : null;
  if (!split) return barChart(base, def, a, grid, col, bars, values);
  const toggle = { kind: 'parts' as const, on: !!pick.split };
  if (!toggle.on) return barChart({ ...base, toggle }, def, a, grid, col, bars, values);
  const names = split.parts.map((p) => p.name).join(' + ');
  return { ...base, toggle, kind: 'parts', means: names, parts: split.parts, rows: split.rows };
}

function barChart(
  base: Base,
  def: TableDef,
  a: TableAnswer,
  grid: Grid,
  col: ColDef,
  bars: ChartBar[],
  values: number[],
): Chart {
  // compared things stay in the order the user gave them, and a mean of a few chosen things says nothing
  const all = def.cmp ? bars : sorted(bars);
  const mean = def.cmp ? null : meanOf(def, a, grid, col, values);
  return {
    ...base,
    kind: 'bars',
    bars: all.slice(0, MAX_BARS),
    more: Math.max(0, all.length - MAX_BARS),
    mean: mean === null ? null : { value: mean, text: fmtCell(mean, Math.max(col.dec, 1) as 1 | 2, false, col.pct) },
  };
}

/** The chart of the table `grid`; `viewId` picks the first column of a ready view. */
export function chartOf(
  def: TableDef,
  a: TableAnswer,
  grid: Grid,
  cols: ColDef[],
  pick: ChartPick,
  viewId: string,
): Chart {
  const list = numberCols(def, grid, cols);
  const columns = list.map((c) => ({ id: c.id, name: c.name }));
  if (!list.length) return { kind: 'none', why: 'Ο πίνακας δεν έχει στήλη με αριθμούς.', columns };
  const col = list.find((c) => c.id === pick.col) ?? firstCol(def, list, viewId);
  const base: Base = {
    columns,
    col: { id: col.id, name: col.name },
    means: col.means,
    dec: col.dec,
    signed: !!col.signed,
    pct: !!col.pct,
  };
  if (def.row.by === 'day')
    return lineOf(
      base,
      grid,
      grid.cols.findIndex((c) => c.id === col.id),
    );
  return groupsOf(def, a, grid, base, col, pick);
}
