// Column insert for a worksheet: the same job as `Sheet.insertRows`, for columns.
//
// Purpose: `insertCols` puts new columns into a sheet and keeps merges, widths, formulas (also of other sheets), the
//   print area, conditional formats and lists in step; `growCols` makes the sum formulas of a group reach the new column.
// Does NOT: own the sheet XML (Sheet does) or know the forms (the ΗΚΑΙ fill decides which column goes where).
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: ported from main (#356, «Δικές μου στήλες» of the ΗΚΑΙ). Written as functions in a file of its own because
//   sheet.ts and workbook.ts are oversize and may only shrink (test/architecture.test.ts).
// Covering test: test/hk-own-cols.test.ts.
import {
  attr,
  colName,
  growColFormula,
  setAttr,
  shiftCellFormulasCols,
  shiftColRef,
  shiftColXmlRefs,
  splitRef,
  MAX_COL,
} from './refs';
import type { Sheet } from './sheet';

/** What `insertCols` needs from the Workbook (a narrow type, so cols.ts never imports workbook.ts). */
export interface ColHost {
  shiftNames(sheet: string, after: number, n: number, cols?: boolean): void;
  shiftForeign(from: Sheet, after: number, n: number, cols?: boolean): void;
}

/** The width of column `c` when `<cols>` of `head` gives it one. */
const widthOf = (head: string, c: number): number | null => {
  for (const m of head.matchAll(/<col\b[^>]*>/g))
    if (Number(attr(m[0], 'min')) <= c && c <= Number(attr(m[0], 'max')) && attr(m[0], 'width') != null)
      return Number(attr(m[0], 'width'));
  return null;
};

/**
 * Puts `n` copies of column `tpl` right after column `after` (1-based); whatever is to the right goes `n` columns right.
 * Cells (format without values), merges (those over the new place grow, those to the right move, those inside the
 * template column are copied), formulas (also in other sheets), widths, print area, names, conditional formats and
 * data checks follow. A formula range that ends just before the new column does not grow by itself: use `growCols`.
 * @returns false when nothing was done (the sheet has an Excel table)
 */
export function insertCols(ws: Sheet, after: number, n: number, tpl: number, wb: ColHost): boolean {
  if (n <= 0) return true;
  const { head: head0, tail: tail0 } = ws.outer;
  if (/<tableParts\b/.test(tail0)) return false;
  const width = widthOf(head0, tpl);
  for (const row of ws.rows) {
    for (const c of row.cells) {
      if (c.col > after) {
        c.col += n;
        c.attrs = setAttr(c.attrs, 'r', colName(c.col) + row.r);
      }
      if (c.inner.includes('<f')) c.inner = shiftCellFormulasCols(c.inner, ws.name, true, after, n);
    }
    const src = row.cells.find((c) => c.col === tpl);
    if (src) {
      const fresh = Array.from({ length: n }, (_, i) => ({
        col: after + 1 + i,
        attrs: setAttr(setAttr(src.attrs, 'r', colName(after + 1 + i) + row.r), 't', null),
        inner: '',
        selfClose: true,
      }));
      row.cells.push(...fresh);
      row.cells.sort((a, b) => a.col - b.col);
    }
  }
  // widths: the <col> to the right move, the one over the new place grows; the new column gets the width of `tpl`
  const head = head0.replace(/<col\b[^>]*?\/>/g, (x) => {
    const min = Number(attr(x, 'min')),
      max = Number(attr(x, 'max'));
    if (min > after)
      return setAttr(setAttr(x, 'min', String(Math.min(MAX_COL, min + n))), 'max', String(Math.min(MAX_COL, max + n)));
    if (max > after) return setAttr(x, 'max', String(Math.min(MAX_COL, max + n)));
    return x;
  });
  const tplMerges: string[] = [];
  let tail = tail0.replace(/<mergeCell ref="([^"]+)"\/>/g, (_m, ref: string) => {
    const [a, b] = ref.split(':');
    const A = splitRef(a),
      B = splitRef(b || a);
    if (A.c === tpl && B.c === tpl) tplMerges.push(ref);
    return `<mergeCell ref="${shiftColRef(ref, after, n)}"/>`;
  });
  if (tplMerges.length) {
    const extra: string[] = [];
    for (let i = 1; i <= n; i++)
      for (const ref of tplMerges)
        extra.push(`<mergeCell ref="${ref.replace(/[A-Z]+(?=\$?\d)/g, colName(after + i))}"/>`);
    tail = tail
      .replace(/<mergeCells count="(\d+)">/, (_m, c) => `<mergeCells count="${Number(c) + extra.length}">`)
      .replace('</mergeCells>', extra.join('') + '</mergeCells>');
  }
  ws.setOuter(shiftColXmlRefs(head, after, n), shiftColXmlRefs(tail, after, n));
  if (width) for (let i = 1; i <= n; i++) ws.setColWidth(after + i, width);
  wb.shiftNames(ws.name, after, n, true);
  wb.shiftForeign(ws, after, n, true);
  return true;
}

/**
 * The formula ranges of column `col` that end at column `last` reach column `to` (the sum of the group took the new
 * column too).
 * @returns how many cells changed
 */
export function growCols(ws: Sheet, col: number, last: number, to: number): number {
  let n = 0;
  for (const row of ws.rows)
    for (const c of row.cells) {
      if (c.col !== col || !c.inner.includes('<f')) continue;
      const inner = c.inner.replace(
        /(<f(?:\s[^>]*)?>)([\s\S]*?)(<\/f>)/g,
        (_m, o: string, body: string, e: string) => o + growColFormula(body, ws.name, true, last, to) + e,
      );
      if (inner !== c.inner) {
        c.inner = inner;
        n++;
      }
    }
  return n;
}
