// The Excel sheet of the table on the screen.
//
// Purpose: `sheetOf(title, grid, turned, span)` = the heads, rows and closing lines as the screen shows them.
// Does NOT: write the file (main/excelAnalysis.ts, unchanged) or add anything the screen does not show.
// Owner layer: renderer/pages/tableview (pure).
// Why: numbers stay numbers; «—» stays text; group lines are rows, as on the screen.
// Covering test: test/tableview-view.test.ts.
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import type { GCell, Grid } from './grid';

/** A number goes to Excel as a number; anything else as the page writes it (a day as dd/mm/yyyy). */
const out = (c: GCell): string | number => (typeof c.value === 'number' ? c.value : c.text);

/** The total column of a turned table: only when it has more than one column of rows. */
export const hasTotalColumn = (g: Grid): boolean => g.rows.length > 1 && g.ends.some((e) => e.key === 'total');

function turnedSheet(g: Grid): Pick<AnalysisSheet, 'heads' | 'rows'> {
  const total = hasTotalColumn(g) ? g.ends.find((e) => e.key === 'total') : undefined;
  return {
    heads: ['', ...g.rows.map((r) => r.label), ...(total ? [total.label] : [])],
    rows: g.cols.map((c, i) => [
      c.name,
      ...g.rows.map((r) => out(r.cells[i])),
      ...(total ? [out(total.cells[i])] : []),
    ]),
  };
}

function normalSheet(g: Grid): Pick<AnalysisSheet, 'heads' | 'rows' | 'total'> {
  const rows = g.rows.map((r) => [
    r.weekday ? r.weekday + ' ' + r.label : r.count ? r.label + ' (' + r.count + ')' : r.label,
    ...r.cells.map(out),
  ]);
  const total = g.ends.find((e) => e.key === 'total');
  const rest = g.ends.filter((e) => e !== total).map((e) => [e.label, ...e.cells.map(out)]);
  return {
    heads: [g.rowHead, ...g.cols.map((c) => c.name)],
    rows: [...rows, ...rest],
    ...(total ? { total: ['', ...total.cells.map(out)] } : {}),
  };
}

/** The one sheet of «Αποθήκευση σε Excel». */
export const sheetOf = (title: string, g: Grid, turned: boolean, span: string): AnalysisSheet => ({
  title,
  span,
  ...(turned ? turnedSheet(g) : normalSheet(g)),
});
