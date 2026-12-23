// The Excel sheet of the table on the screen.
//
// Purpose: `sheetOf(title, grid, turned, span)` = the heads, rows and closing lines as the screen shows them.
// Does NOT: write the file (main/excelAnalysis.ts, unchanged) or add anything the screen does not show.
// Owner layer: renderer/pages/tableview (pure).
// Why: numbers stay numbers; «—» stays text; group lines are rows, as on the screen.
// Covering test: test/tableview-view.test.ts.
import { DIFF_HEAD } from '../../../../core/tableview';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import type { GCell, GCol, Grid } from './grid';

/** A number goes to Excel as a number; anything else as the page writes it (a day as dd/mm/yyyy). */
const out = (c: GCell, col?: GCol): string | number => {
  if (typeof c.value !== 'number') return c.text;
  // an own column goes rounded to its decimals: a long division would make the column wide
  return col?.own ? Number(c.value.toFixed(col.own.dec)) : c.value;
};

/** The total column of a turned table: only when it has more than one column of rows. */
export const hasTotalColumn = (g: Grid): boolean => g.rows.length > 1 && g.ends.some((e) => e.key === 'total');

function turnedSheet(g: Grid): Pick<AnalysisSheet, 'heads' | 'rows'> {
  const total = hasTotalColumn(g) ? g.ends.find((e) => e.key === 'total') : undefined;
  const head = g.rows.map((r) => (r.sub ? r.label + ' ' + r.sub : r.label));
  return {
    heads: ['', ...head, ...(g.diff ? [DIFF_HEAD] : []), ...(total ? [total.label] : [])],
    rows: g.cols.map((c, i) => [
      c.name,
      ...g.rows.map((r) => out(r.cells[i], c)),
      ...(g.diff ? [out(g.diff[i], c)] : []),
      ...(total ? [out(total.cells[i], c)] : []),
    ]),
  };
}

function normalSheet(g: Grid): Pick<AnalysisSheet, 'heads' | 'rows' | 'total'> {
  const line = (cells: GCell[]) => cells.map((c, i) => out(c, g.cols[i]));
  const rows = g.rows.map((r) => [
    r.weekday ? r.weekday + ' ' + r.label : r.count ? r.label + ' (' + r.count + ')' : r.label,
    ...line(r.cells),
  ]);
  const total = g.ends.find((e) => e.key === 'total');
  const rest = g.ends.filter((e) => e !== total).map((e) => [e.label, ...line(e.cells)]);
  return {
    heads: [g.rowHead, ...g.cols.map((c) => c.name)],
    rows: [...rows, ...rest],
    ...(total ? { total: ['', ...line(total.cells)] } : {}),
  };
}

/** The one sheet of «Αποθήκευση σε Excel». */
export const sheetOf = (title: string, g: Grid, turned: boolean, span: string): AnalysisSheet => ({
  title,
  span,
  ...(turned ? turnedSheet(g) : normalSheet(g)),
});
