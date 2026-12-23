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
import { expandPct } from './pctGrid';

/** A number goes to Excel as a number; anything else as the page writes it (a day as dd/mm/yyyy). */
const out = (c: GCell, col?: GCol): string | number => {
  if (typeof c.value !== 'number' || c.asText) return c.text;
  // an own column or row goes rounded to its decimals: a long division would make the column wide
  const dec = c.dec ?? col?.own?.dec;
  return dec === undefined ? c.value : Number(c.value.toFixed(dec));
};

/** The closing lines as columns of a turned table; «Σύνολο» only when it has more than one column of rows. */
export const turnedEnds = (g: Grid): Grid['ends'] => g.ends.filter((e) => e.key !== 'total' || g.rows.length > 1);

/**
 * The table as a form takes it. A form keeps the «Σύνολο» column of a turned table only (core/tableview/paper.ts): its
 * other closing lines stay out, else a form saved earlier would change its columns.
 */
export const formGrid = (g: Grid, turned: boolean): Grid =>
  turned ? { ...g, ends: g.ends.filter((e) => e.key === 'total') } : g;

/** A column head of a turned table, with what the row name says on the screen (weekday, count, days of a period). */
const headOf = (r: Grid['rows'][number]): string => {
  const name = r.weekday ? r.weekday + ' ' + r.label : r.count ? r.label + ' (' + r.count + ')' : r.label;
  return r.sub ? name + ' ' + (r.stepRow ? '(' + r.sub + ')' : r.sub) : name;
};

function turnedSheet(g: Grid): Pick<AnalysisSheet, 'heads' | 'rows'> {
  const ends = turnedEnds(g);
  const lines = [...g.rows, ...(g.mine ?? [])];
  return {
    heads: ['', ...lines.map(headOf), ...(g.diff ? [DIFF_HEAD] : []), ...ends.map((e) => e.label)],
    rows: g.cols.map((c, i) => [
      c.name,
      ...lines.map((r) => out(r.cells[i], c)),
      ...(g.diff ? [out(g.diff[i], c)] : []),
      ...ends.map((e) => out(e.cells[i], c)),
    ]),
  };
}

function normalSheet(g: Grid): Pick<AnalysisSheet, 'heads' | 'rows' | 'total'> {
  const line = (cells: GCell[]) => cells.map((c, i) => out(c, g.cols[i]));
  const rows = [...g.rows, ...(g.mine ?? [])].map((r) => [
    // a line under another line is set in by two spaces for each step
    '  '.repeat(r.depth ?? 0) +
      (r.weekday ? r.weekday + ' ' + r.label : r.count ? r.label + ' (' + r.count + ')' : r.label) +
      (r.stepRow && r.sub ? ' (' + r.sub + ')' : ''),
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
export function sheetOf(title: string, g: Grid, turned: boolean, span: string): AnalysisSheet {
  const wide = expandPct(g);
  return { title, span, ...(turned ? turnedSheet(wide) : normalSheet(wide)) };
}
