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
import { fieldOf } from './words';

/** Heads, rows and the optional total row of one table of a ready analysis. */
export type PlainTable = Pick<AnalysisSheet, 'heads' | 'rows' | 'total'>;

/** True when the numbers of a column can be added up. */
const adds = (q: Query): boolean => q.measure.kind === 'count' || q.measure.kind === 'sum';

/** The table of answer `t` of question `q`. */
export function plainOf(q: Query, t: Table): PlainTable {
  const many = t.cols.length > 1;
  const first = q.by?.length ? fieldOf(q.source, q.by[0].field)?.label || 'Ομάδα' : 'Αριθμός';
  const heads = [first, ...(many ? t.cols.map((c) => c.label) : []), many ? 'Σύνολο' : 'Τιμή'];
  const rows = t.rows.map((r, i) => [r.label, ...(many ? t.cells[i] : []), t.rowTotals[i]]);
  const total = adds(q) && t.rows.length > 1 ? ['Σύνολο', ...(many ? t.colTotals : []), t.total] : undefined;
  return { heads, rows, ...(total ? { total } : {}) };
}

/** The sheet of a part: its title, its table and the PNG of its chart (`png` null = none). */
export const sheetOfTable = (title: string, q: Query, t: Table, png: string | null): AnalysisSheet => ({
  title,
  ...plainOf(q, t),
  ...(png ? { png } : {}),
});
