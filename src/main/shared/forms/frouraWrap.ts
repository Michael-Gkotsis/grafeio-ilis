// A cell of the ΦΡΟΥΡΑ with 2 or more men: wrap and enough height.
//
// Purpose: `wrapMen` (style with wrap + rows high enough for the lines of one cell) and `lineHeights` (the heights of
//   the rows before any change, so two cells of one row never add up) and `writeNames` (the names of the boxes).
// Does NOT: write the names (froura.ts, frouraTables.ts) or fit the letters to the width (the engine `fitSheet`).
// Owner layer: main (architecture), `shared/forms`; uses the Excel engine `shared/excel/xlsx`; no Electron.
// Why: the names of one number go in one cell, one under the other; with no wrap and the height of one line the
//   paper showed them over each other and cut (P-227, sim Report 3). A cell with one man is never touched.
// Covering test: test/froura-two-men.test.ts.
import { colNum, type Sheet, type Workbook } from '../excel/xlsx';

/** Row height before the changes of this fill: `lineHeights(ws)(r)` is stable when `wrapMen` grows the row later. */
export function lineHeights(ws: Sheet): (r: number) => number {
  const seen = new Map<number, number>();
  return (r) => {
    if (!seen.has(r)) seen.set(r, ws.rowHeight(r));
    return seen.get(r)!;
  };
}

/**
 * Gives the cell `ref` (anchor of a merge or a single cell) with `men` >= 2 names wrap, and grows its first row so
 * that the rows it covers are at least `men` lines high (one line = the height the row had; a merged cell over
 * several rows counts the sum, so a box of 3 rows already holds 2 men). `oneLine` comes from `lineHeights`. Rows are
 * never made smaller. Returns the style to use for the cell, or `null` when `men` < 2 (nothing is changed).
 * @decision Michael 7/12 (Q1): the names stay one under the other in the same cell; 2 lines for 2 men, 3 for 3.
 * @see test/froura-two-men.test.ts
 */
export async function wrapMen(
  wb: Workbook,
  ws: Sheet,
  ref: string,
  men: number,
  oneLine: (r: number) => number,
): Promise<number | null> {
  if (men < 2) return null;
  const m = /^([A-Z]+)(\d+)$/.exec(ref)!;
  const r1 = Number(m[2]);
  const box = ws.merges().find((x) => x.r1 === r1 && x.c1 === colNum(m[1]));
  const r2 = box ? box.r2 : r1;
  const have = Array.from({ length: r2 - r1 + 1 }, (_, i) => ws.rowHeight(r1 + i)).reduce((a, b) => a + b, 0);
  const need = men * oneLine(r1);
  if (have < need) ws.setRowHeight(r1, Math.round((ws.rowHeight(r1) + need - have) * 100) / 100);
  return wb.like(ws.style(ref), { wrap: true });
}

/**
 * Writes the names of every box of the form (`cells`: reference in the template → names), one name under the other in
 * the same cell, and gives a cell with 2+ names wrap and height (`wrapMen`). `at` = where a row of the template went.
 */
export async function writeNames(
  wb: Workbook,
  ws: Sheet,
  cells: Map<string, string[]>,
  at: (ref: string) => string,
): Promise<void> {
  const oneLine = lineHeights(ws);
  for (const [ref, names] of cells) {
    if (!names.length) continue;
    ws.set(at(ref), names.join('\n'));
    const wrapped = await wrapMen(wb, ws, at(ref), names.length, oneLine);
    if (wrapped != null) ws.setStyle(at(ref), wrapped);
  }
}
