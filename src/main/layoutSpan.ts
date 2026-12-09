// The unit lines of a sheet that moved to the top right: give them the width of their text.
//
// Purpose: `spanHead` (merge each line of the header to the left, over the columns that are free, until the longest line fits).
// Does NOT: move the header or the date (layout.ts `swapHeadDate` does), change a column width, or touch a header that fits.
// Owner layer: main (architecture), next to layout.ts.
// Why: `swapHeadDate` puts the header in the LAST column of the sheet. On a «Κενός πίνακας» that column is the narrow one
//   («ΥΠΟΓΡΑΦΗ»), so the lines broke inside a word and printed over each other (P-204, sim 17/12).
// Covering test: test/pr212-text-fits.test.ts.
import { colName, type Sheet } from './xlsx';
import { colPxOf } from './shared/forms/headWrite';
import { textPx, type FontSpec } from './textfit';

type Rect = { r1: number; c1: number; r2: number; c2: number };
const PAD = 8; // px: a little room so the last letter is not on the border

/**
 * Extends the header block `head` (one text per row, in its last column) to the left, one merge per row, as far as
 * `floor` (the first column the header may use), until the longest line fits on one line. A line that already fits, or
 * a block that cannot grow, stays as it is. Returns the first column of the block after the change.
 * @see test/pr212-text-fits.test.ts
 */
export function spanHead(ws: Sheet, head: Rect, floor: number, font: FontSpec): number {
  const rows = Array.from({ length: head.r2 - head.r1 + 1 }, (_, i) => head.r1 + i);
  const need = Math.max(0, ...rows.map((r) => textPx(String(ws.get(colName(head.c2) + r) ?? ''), font))) + PAD;
  const width = (c1: number) =>
    Array.from({ length: head.c2 - c1 + 1 }, (_, i) => colPxOf(ws.colWidth(c1 + i))).reduce((a, b) => a + b, 0);
  let c0 = head.c1;
  while (width(c0) < need && c0 > floor) c0--;
  if (c0 === head.c1) return c0;
  for (const r of rows) {
    const own = colName(head.c2) + r;
    const style = ws.style(own);
    const raw = ws.raw(own);
    for (let c = c0; c < head.c2; c++) {
      const at = ws.mergeAt(colName(c) + r);
      if (at) ws.removeMerge(at);
      if (style != null) ws.setStyle(colName(c) + r, style);
    }
    ws.setRaw(own, null); // the text of a merge sits in its first cell
    if (raw) ws.setRaw(colName(c0) + r, raw);
    ws.addMerge(colName(c0) + r + ':' + own);
  }
  return c0;
}
