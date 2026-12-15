// The table view of a chart: the same numbers as plain rows.
// Purpose: `TableData` and the builders that turn the data of a chart into it, so every chart has a «Πίνακας».
// Does NOT: render the table (ChartFrame does) or format dates.
// Owner layer: renderer/shared/ui/charts/model. Why: a chart is never the only copy of a number (screen readers,
//   print, copying into a letter).
// Covering test: test/charts-model.test.ts, test/charts-render.test.tsx.
import { fmtNum } from './scale';
import type { Series } from './series';

/** A table of text cells: one heading row and body rows. */
export interface TableData {
  head: string[];
  rows: string[][];
}

const cell = (v: number | null, fmt: (n: number) => string): string => (v == null ? '–' : fmt(v));

/**
 * Rows = categories, columns = series (and a «Σύνολο» column when `total`).
 * @param corner - heading of the first column (what a row is, e.g. «Μέρα»)
 * @param fmt - number to text, default Greek style with one decimal
 */
export function seriesTable(
  corner: string,
  categories: string[],
  series: Series[],
  total = false,
  fmt: (n: number) => string = fmtNum,
): TableData {
  const head = [corner, ...series.map((s) => s.name), ...(total ? ['Σύνολο'] : [])];
  const rows = categories.map((c, i) => {
    const vs = series.map((s) => s.values[i] ?? null);
    const sum = vs.reduce<number>((a, v) => a + (v ?? 0), 0);
    return [c, ...vs.map((v) => cell(v, fmt)), ...(total ? [fmt(sum)] : [])];
  });
  return { head, rows };
}
