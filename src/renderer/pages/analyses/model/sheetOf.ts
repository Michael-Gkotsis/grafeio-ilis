// The table of an answer as plain rows for the Excel of a ready analysis.
//
// Purpose: `sheetOfTable(title, q, t)` = the heads, rows and total the table of the screen shows (a 2-D answer is
//   rows × columns with the totals; a one-group answer is the group and its value), `PlainTable` (the shape that the special
//   parts also make).
// Does NOT: draw, make a picture or write a file (main/excelAnalysis.ts does).
// Owner layer: renderer/pages/analyses. Why: the Excel must hold the same numbers as the screen, so both read the `Table`.
//   A total row is made only for a count or a sum: the total of a mean or a share means nothing.
// Covering test: test/analyses-ready.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { dmy } from '../../../../core/lib/dates';
import { fieldOf } from './words';

/** Heads, rows and the optional total row of one table of a ready analysis. */
export type PlainTable = Pick<AnalysisSheet, 'heads' | 'rows' | 'total'>;

const YES_NO = new Set(['Ναι', 'Όχι']);

/** True when the numbers of a column can be added up. */
const adds = (q: Query): boolean => q.measure.kind === 'count' || q.measure.kind === 'sum';

/** The table of answer `t` of question `q`. */
export function plainOf(q: Query, t: Table): PlainTable {
  const many = t.cols.length > 1;
  const first = q.by?.length ? fieldOf(q.source, q.by[0].field)?.label || 'Ομάδα' : 'Αριθμός';
  // a «Ναι» / «Όχι» column says nothing alone on paper: «ΣΚ ή αργία: Ναι»
  const second = q.by?.[1] ? fieldOf(q.source, q.by[1].field)?.label : undefined;
  const colHead = (label: string): string => (second && YES_NO.has(label) ? second + ': ' + label : label);
  const heads = [first, ...(many ? t.cols.map((c) => colHead(c.label)) : []), many ? 'Σύνολο' : 'Τιμή'];
  const rows = t.rows.map((r, i) => [r.label, ...(many ? t.cells[i] : []), t.rowTotals[i]]);
  const total = adds(q) && t.rows.length > 1 ? ['Σύνολο', ...(many ? t.colTotals : []), t.total] : undefined;
  return { heads, rows, ...(total ? { total } : {}) };
}

/** «01/10/2026 – 31/12/2026», or one day. */
export const spanWords = (q: Pick<Query, 'range'>): string =>
  q.range.from === q.range.to ? dmy(q.range.from) : dmy(q.range.from) + ' – ' + dmy(q.range.to);

/** The sheet of a part: its title, its table and the PNG of its chart (`png` null = none). */
export const sheetOfTable = (title: string, q: Query, t: Table, png: string | null): AnalysisSheet => ({
  title,
  ...plainOf(q, t),
  span: spanWords(q),
  ...(png ? { png } : {}),
});

/** The sheet of a distribution: how many people fall in each bucket («Πόσες φορές» / «Άτομα»), with the PNG of its chart. */
export const sheetOfDist = (title: string, q: Query, dist: Table, png: string | null): AnalysisSheet => ({
  title,
  heads: ['Πόσες φορές', 'Άτομα'],
  rows: dist.rows.map((r, i) => [r.label, dist.rowTotals[i]]),
  total: ['Σύνολο', dist.total],
  span: spanWords(q),
  ...(png ? { png } : {}),
});
