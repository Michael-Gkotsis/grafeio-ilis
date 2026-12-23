// The table while the window «Δική μου στήλη» is open, and the trial of the formula.
//
// Purpose: `liveDef` = the table with the draft column and the columns its formula needs; `trimShown` = the answer
//   without those extra columns; `trialOf` = the first rows and the «Σύνολο» line with their numbers in the formula.
// Does NOT: ask (useTable.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the trial takes its numbers from the same answer the table is drawn from, so they cannot differ.
// Covering test: test/tableview-own-draft.test.ts.
import {
  colsIn,
  fmtCell,
  fmtDay,
  holds,
  MAX_COLS,
  workWords,
  type ColText,
  type OwnCol,
  type TableAnswer,
  type TableDef,
  type TRow,
} from '../../../../core/tableview';
import { saveOwn } from './ownEdit';

/** A table to ask with more columns than the screen shows. */
export interface Live {
  def: TableDef;
  /** The id of the draft column, which the grid marks. */
  col: string;
  /** The columns at the end of `def.cols` that only the trial reads. */
  extra: string[];
}

/** The table with `col` in it, and the columns of its formula that the table does not show. */
export function liveDef(def: TableDef, col: OwnCol): Live {
  const next = saveOwn(def, col);
  const extra = colsIn(col.f).filter((id) => !next.cols.includes(id));
  // why none: a full table has no room, the trial then shows «—» for the columns not in it
  if (next.cols.length + extra.length > MAX_COLS) return { def: next, col: col.id, extra: [] };
  return { def: { ...next, cols: [...next.cols, ...extra] }, col: col.id, extra };
}

/** The table while the calculation is not whole: only the columns it names, so their numbers show. */
export function partLive(def: TableDef, ids: string[]): Live | null {
  const extra = [...new Set(ids)].filter((id) => !def.cols.includes(id));
  if (!extra.length || def.cols.length + extra.length > MAX_COLS) return null;
  return { def: { ...def, cols: [...def.cols, ...extra] }, col: '', extra };
}

/** The question and the answer without the extra columns (they are the last ones). */
export function trimShown(def: TableDef, a: TableAnswer, extra: string[]): { def: TableDef; answer: TableAnswer } {
  if (!extra.length) return { def, answer: a };
  const n = def.cols.length - extra.length;
  const cut = <T extends { cells: TRow['cells'] }>(x: T): T => ({ ...x, cells: x.cells.slice(0, n) });
  const ownRows = a.ownRows?.map((r) => ({
    ...cut(r),
    cells: r.cells.slice(0, n),
    fmt: r.fmt.slice(0, n),
    parts: r.parts.map(cut),
  }));
  return {
    def: { ...def, cols: def.cols.slice(0, n) },
    answer: { ...a, rows: a.rows.map(cut), ends: a.ends.map(cut), ...(ownRows ? { ownRows } : {}) },
  };
}

/** One line of the trial. */
export interface TrialLine {
  key: string;
  name: string;
  work: string;
  result: string;
  total?: boolean;
}

/** True when a missing result comes from a division by zero: every column has a number. */
const byZero = (col: OwnCol, cells: Record<string, TRow['cells'][number]>): boolean =>
  (holds(col.f, 'op') || holds(col.f, 'share')) && colsIn(col.f).every((id) => typeof cells[id] === 'number');

function lineOf(
  def: TableDef,
  col: OwnCol,
  texts: ColText[],
  row: { key: string; cells: TRow['cells'] },
  name: string,
): TrialLine {
  const cells = Object.fromEntries(def.cols.map((id, i) => [id, row.cells[i] ?? null]));
  const value = cells[col.id] ?? null;
  const zero = value === null && byZero(col, cells);
  return {
    key: row.key,
    name,
    work: zero ? workWords(col.f, texts, cells) + ' · διαίρεση με 0' : workWords(col.f, texts, cells),
    result: fmtCell(value, col.dec, false, col.show === 'pct'),
  };
}

/** The first three rows and the «Σύνολο» line; `def` and `a` are the asked ones, with the extra columns. */
export function trialOf(def: TableDef, a: TableAnswer, col: OwnCol, texts: ColText[]): TrialLine[] {
  if (!def.cols.includes(col.id)) return [];
  const day = def.row.by === 'day';
  const rows = a.rows.filter((r) => r.kind === 'row' && !r.depth).slice(0, 3);
  const lines = rows.map((r) => lineOf(def, col, texts, r, day ? fmtDay(r.key) : r.label));
  const total = a.ends.find((e) => e.key === 'total');
  if (!total || col.end === 'none') return lines;
  const end = { ...lineOf(def, col, texts, total, 'Σύνολο'), total: true };
  // a sum of the rows has no formula to show
  return [...lines, col.end === 'sum' ? { ...end, work: 'άθροισμα των γραμμών' } : end];
}

/** The first row of the asked table: its name and the written number of each column of it. */
export interface FirstRow {
  name: string;
  numbers: Record<string, string>;
}

/** The numbers beside the lines of a calculation; null before the table has answered. */
export function firstNumbers(
  full: { def: TableDef; answer: TableAnswer } | undefined,
  texts: ColText[],
): FirstRow | null {
  const row = full?.answer.rows.find((r) => r.kind === 'row' && !r.depth);
  if (!full || !row) return null;
  const numbers = full.def.cols.flatMap((id, i) => {
    const t = texts.find((x) => x.id === id);
    return t ? [[id, fmtCell(row.cells[i] ?? null, t.dec, !!t.signed, t.pct)]] : [];
  });
  return { name: full.def.row.by === 'day' ? fmtDay(row.key) : row.label, numbers: Object.fromEntries(numbers) };
}
