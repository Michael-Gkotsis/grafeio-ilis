// Another formula in a cell that has a formula already.
//
// Purpose: `reFormula` replaces the formula text of a cell and keeps everything else of the cell (style, the value
//   Excel computed, which stays until the file opens again). A shared formula becomes a plain one.
// Does NOT: make a formula in a cell that has none (`Sheet.setFormula` does), or check the formula.
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ (step 4b) makes the totals of a form count a new row or column. Ported from
//   main (`Sheet.reFormula`). Written as a function in a file of its own because sheet.ts is oversize and may only
//   shrink (test/architecture.test.ts).
// Covering test: test/cell-map-grow.test.ts.
import { splitRef } from './refs';
import { esc } from './text';
import type { Sheet } from './sheet';

const F_TAG = /<f(\s[^>]*)?(?:\/>|>[\s\S]*?<\/f>)/;

/**
 * Puts the formula `f` (without «=») in the cell `ref`, in the place of the formula it has. Nothing happens when the
 * cell has no formula.
 */
export function reFormula(ws: Sheet, ref: string, f: string): void {
  const at = splitRef(ref);
  const cell = ws.rows.find((row) => row.r === at.r)?.cells.find((one) => one.col === at.c);
  if (cell?.inner.includes('<f')) cell.inner = cell.inner.replace(F_TAG, () => `<f>${esc(f)}</f>`);
}
