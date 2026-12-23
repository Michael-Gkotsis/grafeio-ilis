// What «Γράφημα» shows for the table on the screen: the type, the columns and the rows the user chose.
//
// Purpose: `chartOf(def, answer, grid, cols, look, viewId)` = a plain model that the screen and the picture of the file
//   draw.
// Does NOT: count anything the engine did not (it only sorts, folds and checks the numbers of the answer) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the chart must say what the table says, so every number is the text of its cell (model/grid.ts).
// Covering test: test/tableview-chart.test.ts, test/tableview-chart-types.test.ts.
import { fmtCell, type ColDef, type TableAnswer, type TableDef } from '../../../../core/tableview';
import type { ChartLook, ChartType } from '../../../../core/tableview/chartLook';
import { foldColumn } from '../../../../core/tableview/ends';
import { bucketsOf, countSentence } from './chartCount';
import { gather, isRatio, type Gathered, type ListCol, type Picked, type RowChoice } from './chartData';
import type { ChartNumber, ChartRow, ChartSeries, ChartSlot } from './chartNumbers';
import { proposedType, typesOf, whyNot, type TypeChoice } from './chartTypes';
import type { Grid } from './grid';

export type { ChartNumber, ChartRow, ChartSeries, ListCol, RowChoice, TypeChoice };

/** The two lines above the chart: the types, the columns and the rows. */
export interface ChartHead {
  types: TypeChoice[];
  chosen: ChartSeries[];
  list: ListCol[];
  rows: RowChoice[];
  /** A chart of parts, where an own row and the rows it is made of are never both in. */
  cut?: boolean;
}

/** One piece of a pie. */
export interface ChartSlice extends ChartNumber {
  key: string;
  label: string;
  slot: ChartSlot;
  /** The list it opens. */
  row: string;
  col: string;
  who: string;
}

interface Base {
  head: ChartHead;
  /** The heading of the picture: the column, or the row whose pieces show; '' when the legend says it. */
  name: string;
  /** The sentence above the drawing, or ''. */
  means: string;
  dec: 0 | 1 | 2;
  signed: boolean;
  pct: boolean;
}

/** What the chart draws. */
export type Chart =
  | { kind: 'none'; why: string; head?: ChartHead }
  | (Base & {
      kind: 'bars';
      series: ChartSeries[];
      rows: ChartRow[];
      more: number;
      mean: { value: number; text: string } | null;
    })
  | (Base & { kind: 'columns' | 'line' | 'stack'; series: ChartSeries[]; rows: ChartRow[]; today: number })
  | (Base & { kind: 'pie'; slices: ChartSlice[] })
  | (Base & { kind: 'count'; buckets: { label: string; n: number }[] });

/** The most rows of bars. */
export const MAX_BARS = 30;

/** A ratio of totals is the mean of a ratio column; the other columns average the rows that are shown. */
function meanOf(def: TableDef, a: TableAnswer, grid: Grid, col: ColDef, g: Gathered): number | null {
  // an own row counts rows that are already in the mean
  const rows = g.rows.filter((r) => !r.mine);
  const values = rows.flatMap((r) => (r.values[0].value === null ? [] : [r.values[0].value!]));
  if (values.length < 2) return null;
  if (isRatio(def, col)) {
    // the total of the table is of all the rows: with some left out there is no honest ratio
    if (rows.length < g.choices.filter((c) => !c.mine).length) return null;
    const at = grid.cols.findIndex((c) => c.id === col.id);
    const total = grid.ends.find((e) => e.key === 'total')?.cells[at]?.value;
    if (typeof total === 'number') return total;
    const [n, d] = a.ratios?.[col.id] ?? [0, 0];
    if (d) return Math.round((n / d) * 10 ** Math.max(col.dec, 1)) / 10 ** Math.max(col.dec, 1);
  }
  const v = foldColumn(values, 'mean', col.dec === 2 ? 2 : 1);
  return typeof v === 'number' ? v : null;
}

const seriesOf = (chosen: Picked[]): ChartSeries[] =>
  chosen.map((p) => ({ id: p.col.id, name: p.col.name, slot: p.slot as ChartSlot }));

/** The largest first; rows with no number go last and keep the order of the table. */
const sorted = (rows: ChartRow[]): ChartRow[] => [
  ...rows.filter((r) => r.values[0].value !== null).sort((x, y) => y.values[0].value! - x.values[0].value!),
  ...rows.filter((r) => r.values[0].value === null),
];

function barsChart(base: Base, def: TableDef, a: TableAnswer, grid: Grid, g: Gathered): Chart {
  const col = g.chosen[0].col;
  // compared things stay in the order the user gave them, and a mean of a few chosen things says nothing
  const all = def.cmp ? g.rows : sorted(g.rows);
  const mean = def.cmp || g.chosen.length > 1 ? null : meanOf(def, a, grid, col, g);
  return {
    ...base,
    kind: 'bars',
    series: seriesOf(g.chosen),
    rows: all.slice(0, MAX_BARS),
    more: Math.max(0, all.length - MAX_BARS),
    mean: mean === null ? null : { value: mean, text: fmtCell(mean, Math.max(col.dec, 1) as 1 | 2, false, col.pct) },
  };
}

/** Days stop at the last one with a number. */
function untilLast(rows: ChartRow[]): ChartRow[] {
  const last = rows.reduce((n, r, i) => (r.values.every((v) => v.value === null) ? n : i), -1);
  return rows.slice(0, last + 1);
}

const sumOf = (values: ChartNumber[], col: ColDef): ChartNumber => {
  const value = values.reduce((t, v) => t + (v.value ?? 0), 0);
  return { value, text: fmtCell(value, col.dec, !!col.signed, col.pct), press: false };
};

/** The parts of «Δύναμη» on top of each other, or the chosen columns. */
function stacked(g: Gathered): { series: ChartSeries[]; rows: ChartRow[] } {
  const split = g.split;
  if (!split) {
    const col = g.chosen[0].col;
    return { series: seriesOf(g.chosen), rows: g.rows.map((r) => ({ ...r, total: sumOf(r.values, col) })) };
  }
  return {
    series: split.parts.map((p, i) => ({ id: p.id, name: p.name, slot: (i + 1) as ChartSlot })),
    rows: g.rows.map((r) => ({ ...r, total: r.values[0], values: split.numbers.get(r.key)! })),
  };
}

function plotChart(base: Base, def: TableDef, kind: 'columns' | 'line' | 'stack', g: Gathered): Chart {
  const made = kind === 'stack' ? stacked(g) : { series: seriesOf(g.chosen), rows: g.rows };
  const rows = def.row.by === 'day' ? untilLast(made.rows) : made.rows;
  const means = kind === 'stack' && g.split ? made.series.map((s) => s.name).join(' + ') : base.means;
  return { ...base, means, kind, series: made.series, rows, today: rows.findIndex((r) => r.today) };
}

/** The pieces are columns (or parts) of one row, or of the chosen rows together. */
function columnSlices(grid: Grid, g: Gathered): { about: string; slices: ChartSlice[] } {
  const one = g.rows.length === 1 ? g.rows[0] : null;
  const who = one?.who ?? 'Σύνολο';
  const row = one?.key ?? 'total';
  const make = (id: string, label: string, slot: ChartSlot, n: ChartNumber): ChartSlice => ({
    ...n,
    key: id,
    label,
    slot,
    row,
    col: id,
    who,
  });
  if (g.split && one) {
    const numbers = g.split.numbers.get(one.key)!;
    return { about: who, slices: g.split.parts.map((p, i) => make(p.id, p.name, (i + 1) as ChartSlot, numbers[i])) };
  }
  const total = grid.ends.find((e) => e.key === 'total');
  const everyRow = g.rows.every((r) => !r.mine) && g.rows.length === g.choices.filter((c) => !c.mine).length;
  const slices = g.chosen.map((p, i) => {
    const values = g.rows.map((r) => r.values[i]);
    const at = grid.cols.findIndex((c) => c.id === p.col.id);
    // the list of a total is of every row of the table
    const press = one ? values[0].press : everyRow && !!total?.cells[at]?.press;
    return make(p.col.id, p.col.name, p.slot as ChartSlot, { ...sumOf(values, p.col), press });
  });
  return { about: who, slices };
}

/** The pieces are the rows of one column; their colours follow the order of the table. */
function rowSlices(g: Gathered): ChartSlice[] {
  const col = g.chosen[0].col;
  return g.rows.map((r, i) => ({
    ...r.values[0],
    key: r.key,
    label: r.label,
    slot: i < 4 ? ((i + 1) as ChartSlot) : 'other',
    row: r.key,
    col: col.id,
    who: r.who,
  }));
}

function pieChart(base: Base, grid: Grid, g: Gathered): Chart {
  const byColumn = g.chosen.length > 1 || (!!g.split && g.rows.length === 1);
  const made = byColumn ? columnSlices(grid, g) : null;
  const slices = (made?.slices ?? rowSlices(g))
    .filter((s) => (s.value ?? 0) > 0)
    .sort((x, y) => y.value! - x.value!);
  return { ...base, ...(made ? { name: made.about, means: made.about } : {}), kind: 'pie', slices };
}

function countChart(base: Base, g: Gathered): Chart {
  const values = g.rows.flatMap((r) => (r.mine || r.values[0].value === null ? [] : [r.values[0].value!]));
  return { ...base, kind: 'count', means: countSentence(g.chosen[0].col), buckets: bucketsOf(values) };
}

const emptyColumn = (name: string): string => 'Η στήλη «' + name + '» δεν έχει αριθμούς σε αυτόν τον πίνακα.';

function built(kind: ChartType, base: Base, def: TableDef, a: TableAnswer, grid: Grid, g: Gathered): Chart {
  if (kind === 'bars') return barsChart(base, def, a, grid, g);
  if (kind === 'pie') return pieChart(base, grid, g);
  if (kind === 'count') return countChart(base, g);
  return plotChart(base, def, kind, g);
}

/** A column shown only as a percentage is drawn as percentages: never added up, one decimal. */
const shownAsPct = (grid: Grid, cols: ColDef[]): ColDef[] =>
  cols.map((c, i) => (grid.cols[i]?.pct === 'pct' ? { ...c, pct: true, dec: 1, signed: false, total: 'ratio' } : c));

/** The types whose pieces must not count a soldier twice. */
const isCut = (t: ChartType): boolean => t === 'pie' || t === 'stack';

/** The chart of the table `grid`; `viewId` picks the first column of a ready view. */
export function chartOf(
  def: TableDef,
  a: TableAnswer,
  grid: Grid,
  cols: ColDef[],
  look: ChartLook,
  viewId: string,
): Chart {
  cols = shownAsPct(grid, cols);
  const whole = gather(def, a, grid, cols, look, viewId);
  if (!whole) return { kind: 'none', why: 'Ο πίνακας δεν έχει στήλη με αριθμούς.' };
  const parts = grid.mine ? gather(def, a, grid, cols, look, viewId, true)! : whole;
  const factsFor = (t: ChartType) => (isCut(t) ? parts : whole).facts;
  const types = typesOf(whole.facts).map((t) => (isCut(t.type) ? { ...t, why: whyNot(t.type, parts.facts) } : t));
  const chosen = look.type && !whyNot(look.type, factsFor(look.type)) ? look.type : proposedType(whole.facts);
  const g = isCut(chosen) ? parts : whole;
  const head: ChartHead = {
    types,
    chosen: seriesOf(g.chosen),
    list: g.list,
    rows: g.choices,
    ...(g !== whole ? { cut: true } : {}),
  };
  const nothing = (why: string): Chart => ({ kind: 'none', why, head });
  if (!g.choices.length) return nothing('Ο πίνακας δεν έχει γραμμές.');
  if (!g.rows.length) return nothing('Δεν διάλεξες καμία γραμμή.');
  if (g.rows.every((r) => r.values.every((v) => v.value === null))) return nothing(emptyColumn(g.chosen[0].col.name));
  const col = g.chosen[0].col;
  const one = g.chosen.length === 1;
  const base: Base = {
    head,
    name: one ? col.name : '',
    means: one ? col.means : '',
    dec: col.dec,
    signed: !!col.signed,
    pct: !!col.pct,
  };
  return built(chosen, base, def, a, grid, g);
}
