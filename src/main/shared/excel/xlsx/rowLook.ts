// Row helpers for a worksheet: copy the look of a row, ask for a formula in a row, pull the start of a list range.
//
// Purpose: `copyLook` (the height and the cell styles of a row, without values or formulas, for new rows that copy an
//   existing one), `rowHasFormula`, `pullStarts` (formula ranges that start at a row start at another).
// Does NOT: own the sheet XML (Sheet does) or know the forms (formEdit.ts decides what to copy).
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: ported from main (#395). Written as functions in a file of its own because sheet.ts is oversize and may only
//   shrink (test/architecture.test.ts).
// Covering test: test/form-edit.test.ts.
import { colName, pullFormula, setAttr } from './refs';
import type { Sheet } from './sheet';

/**
 * The look of row `from` (height, style of each cell) on row `to`, with no values and no formulas. For new rows that
 * copy an existing one. Nothing happens when row `from` does not exist.
 */
export function copyLook(ws: Sheet, from: number, to: number): void {
  const src = ws.rows.find((y) => y.r === from);
  if (!src) return;
  let dst = ws.rows.find((y) => y.r === to);
  if (!dst) {
    dst = { r: to, attrs: ` r="${to}"`, cells: [] };
    ws.rows.push(dst);
    ws.rows.sort((a, b) => a.r - b.r);
  }
  dst.attrs = setAttr(src.attrs, 'r', String(to));
  dst.cells = src.cells.map((c) => ({
    col: c.col,
    attrs: setAttr(setAttr(c.attrs, 'r', colName(c.col) + to), 't', null),
    inner: '',
    selfClose: true,
  }));
}
/** True when some cell of row `r` has a formula. */
export const rowHasFormula = (ws: Sheet, r: number): boolean =>
  !!ws.rows.find((y) => y.r === r)?.cells.some((c) => c.inner.includes('<f'));
/**
 * Formula ranges toward the sheet `sheet` that start at row `from` start at row `to` (`pullFormula`).
 * @returns how many cells changed
 */
export function pullStarts(ws: Sheet, sheet: string, from: number, to: number): number {
  let n = 0;
  for (const row of ws.rows)
    for (const c of row.cells) {
      if (!c.inner.includes('<f')) continue;
      const inner = c.inner.replace(
        /(<f(?:\s[^>]*)?>)([\s\S]*?)(<\/f>)/g,
        (_m, o: string, body: string, e: string) => o + pullFormula(body, sheet, sheet === ws.name, from, to) + e,
      );
      if (inner !== c.inner) {
        c.inner = inner;
        n++;
      }
    }
  return n;
}
