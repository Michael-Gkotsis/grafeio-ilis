// The table of an answer as plain rows for the Excel of a ready analysis.
//
// Purpose: `sheetOfTable(title, q, t)` = the heads, rows and total the table of the screen shows (a 2-D answer is
//   rows × columns with the totals; a one-group answer is the group and its value), `PlainTable` (the shape that the special
//   parts also make).
// Does NOT: draw, make a picture or write a file (main/excelAnalysis.ts does).
// Owner layer: renderer/pages/analyses (the plain table itself is core/analytics/plain.ts). Why: the Excel must hold the same numbers as the screen, so both read the `Table`.
//   A total row is made only for a count or a sum: the total of a mean or a share means nothing.
// Covering test: test/analyses-ready.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { plainOf, spanWords } from '../../../../core/analytics/plain';

export { plainOf, spanWords, type PlainTable } from '../../../../core/analytics/plain';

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
