// The matrix of an answer: the rows, the columns, the text and the colour step of every cell, the totals and the legend.
//
// Purpose: pure `buildMatrix(q, t, colour)` turns a `Table` into what ResultTable draws. The totals are the totals of the
//   table (`rowTotals`, `colTotals`, `total`), never added again here, so the table and every chart say the same numbers.
//   `heatStep` / `heatRange` (the five steps of ONE olive ramp over the cells that count), `MAX_COLS` / `MAX_ROWS`.
// Does NOT: run the question, draw (ui/MatrixView.tsx), change the question (matrixChoice.ts) or know people (the press
//   gives a `Cell` and WhoList reads the table).
// Owner layer: renderer/pages/analyses. Why: the colour says «πού είναι πολλά» only when the cells are comparable: a
//   part month, a «—» and a total are left out of the range, and the legend writes the range it used.
// Covering test: test/analyses-matrix.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import { fmtNum, fmtPercent, fmtSigned } from '../../../shared/ui/charts';
import { cellChoiceOf, type CellChoice } from './matrixChoice';
import { partOf } from './matrixPart';
import { ALL_ROWS, WHOLE_ROW, type Cell } from './view';
import { fieldOf } from './words';

/** The most columns and rows drawn; the totals still count all of them. */
export const MAX_COLS = 40;
export const MAX_ROWS = 200;
/** The steps of the ramp (`--chart-seq-1`…`--chart-seq-5`). */
export const HEAT_STEPS = 5;

/** A heading: the text and, for a part month or week, the words that say so. */
export interface MxHead {
  key: string;
  label: string;
  part: string | null;
}
/** One cell: its text, its colour step (null = no colour), the table cell it opens, and whether it is a «—» or a total. */
export interface MxCell {
  text: string;
  heat: number | null;
  part: boolean;
  none: boolean;
  at: Cell;
}
/** The range of the colour, in words and numbers. */
export interface Legend {
  lo: number;
  hi: number;
  text: string;
}
/** What the screen draws. */
export interface Matrix {
  corner: string;
  rows: MxHead[];
  cols: MxHead[];
  body: MxCell[][];
  /** The «Σύνολο» column (two or more columns only) and row (two or more rows only). */
  rowSums: MxCell[] | null;
  colSums: MxCell[] | null;
  total: MxCell | null;
  legend: Legend | null;
  /** Lines for under the table: what was cut, which period is partial. */
  notes: string[];
  /** True when the drawn cells are coloured. */
  heat: boolean;
}

/** The colour step 1…`HEAT_STEPS` of `v` in `lo`…`hi`; null when the range is one value (nothing to tell apart). */
export function heatStep(v: number, lo: number, hi: number): number | null {
  if (!(hi > lo)) return null;
  return Math.min(HEAT_STEPS, 1 + Math.floor(((v - lo) / (hi - lo)) * HEAT_STEPS));
}
/** The smallest and biggest of `values`; null when there are none. */
export function heatRange(values: number[]): { lo: number; hi: number } | null {
  if (!values.length) return null;
  return { lo: Math.min(...values), hi: Math.max(...values) };
}

/** The text of a number for the choice and the measure of the question. */
export function fmtCell(v: number, q: Query, choice: CellChoice | null): string {
  const k = q.measure.kind;
  if (k === 'shareRow' || k === 'shareCol' || k === 'shareTotal') return fmtPercent(v);
  if (choice === 'diff') return fmtSigned(v);
  return choice === 'perPerson' ? fmtNum(v, 2) : fmtNum(v);
}
const headOf = (q: Query, dim: 0 | 1, k: { key: string; label: string }): MxHead => ({
  key: k.key,
  label: k.label,
  part: partOf(q, dim, k.key),
});

/** The matrix of table `t` for question `q`; `colour` = false draws no colour (and no legend). */
export function buildMatrix(q: Query, t: Table, colour: boolean): Matrix {
  const choice = cellChoiceOf(q);
  const two = t.cols.length > 1;
  const nCols = Math.min(t.cols.length, MAX_COLS);
  const nRows = Math.min(t.rows.length, MAX_ROWS);
  const rows = t.rows.slice(0, nRows).map((r) => headOf(q, 0, r));
  // one column is the value itself: it is called «Τιμή», as the table has always said
  const cols = t.cols.slice(0, nCols).map((c) => (two ? headOf(q, 1, c) : { key: c.key, label: 'Τιμή', part: null }));
  const none = (i: number, j: number): boolean => !!t.none?.cells[i]?.[j];
  const part = (i: number, j: number): boolean => !!rows[i].part || !!cols[j].part;
  // the colour counts only the cells that can be compared: no part period, no «—»; a difference has two sides, so no colour
  const counted: number[] = [];
  if (colour && choice !== 'diff')
    for (let i = 0; i < nRows; i++)
      for (let j = 0; j < nCols; j++) if (!part(i, j) && !none(i, j)) counted.push(t.cells[i][j]);
  const range = heatRange(counted);
  const heat = !!range && range.hi > range.lo;
  const sum = (v: number, isNone: boolean | undefined, at: Cell): MxCell => ({
    text: isNone ? '—' : fmtCell(v, q, choice),
    heat: null,
    part: false,
    none: !!isNone,
    at,
  });
  const body = rows.map((_, i) =>
    cols.map((_c, j): MxCell => {
      const v = t.cells[i][j];
      const grey = part(i, j);
      return {
        text: none(i, j) ? '—' : fmtCell(v, q, choice),
        heat: range && heat && !grey && !none(i, j) ? heatStep(v, range.lo, range.hi) : null,
        part: grey,
        none: none(i, j),
        at: { i, j },
      };
    }),
  );
  const notes = notesOf(q, t, rows, cols);
  return {
    corner: q.by?.length ? (fieldOf(q.source, q.by[0].field)?.label ?? 'Ομάδα') : 'Αριθμός',
    rows,
    cols,
    body,
    rowSums: two ? rows.map((_, i) => sum(t.rowTotals[i], t.none?.rowTotals[i], { i, j: WHOLE_ROW })) : null,
    colSums:
      t.rows.length > 1 ? cols.map((_, j) => sum(t.colTotals[j], t.none?.colTotals[j], { i: ALL_ROWS, j })) : null,
    total: two && t.rows.length > 1 ? sum(t.total, t.none?.total, { i: ALL_ROWS, j: WHOLE_ROW }) : null,
    legend: heat && range ? { ...range, text: legendText(range.lo, range.hi, q, choice) } : null,
    notes,
    heat,
  };
}
const legendText = (lo: number, hi: number, q: Query, choice: CellChoice | null): string =>
  `χρώμα: από ${fmtCell(lo, q, choice)} ως ${fmtCell(hi, q, choice)}`;

function notesOf(q: Query, t: Table, rows: MxHead[], cols: MxHead[]): string[] {
  const out: string[] = [];
  const cut: string[] = [];
  if (cols.length < t.cols.length) cut.push(`τις πρώτες ${cols.length} στήλες από ${t.cols.length}`);
  if (rows.length < t.rows.length) cut.push(`τις πρώτες ${rows.length} γραμμές από ${t.rows.length}`);
  if (cut.length) out.push(`Δείχνει ${cut.join(' και ')}· τα σύνολα μετρούν όλες.`);
  const parts = [...new Set([...rows, ...cols].filter((h) => h.part).map((h) => `${h.label}: ${h.part}`))];
  if (parts.length)
    out.push(`${parts.join(' · ')}. Φαίνεται γκρι και δεν μπαίνει στο χρώμα, για να μη μοιάζει «λίγο».`);
  if (q.measure.kind === 'diffMean')
    out.push('Η διαφορά από τον μέσο όρο δεν έχει χρώμα: το + και το − λένε την πλευρά.');
  return out;
}
