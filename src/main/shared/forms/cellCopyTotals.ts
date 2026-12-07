// The totals of a unit's form after a copy of rows (template map, P-153).
//
// Purpose: `growTotals` runs after a `copy` row change: a formula of the sheet whose range ends at row `to` (the row the
//   copy went below) and starts above it counts the new rows too (SUM(C10:C28) → SUM(C10:C33)); a formula that has some
//   other reference to row `to` is given back as a note, so that the screen «Χάρτης…» (`MapModel.opNotes`) lists it.
// Does NOT: touch the unit's file on the disk, change a formula of another sheet, or rewrite a term of a sum or a single
//   cell (only a range that ends at the row is certain: the rule of `takeIn` in cellGrowRefs.ts for the new row of the ΗΚΑΙ).
// Owner layer: main (architecture), `shared/forms`.
// Why: the paper said «ΣΥΝΟΛΟ ΥΠΗΡΕΣΙΩΝ: 18» with 23 names, because =COUNTA(C10:C28) did not reach the 5 copied rows. A shared
//   formula (a drag in Excel) becomes plain first, as in cellGrow.ts; when that cannot be done the totals stay as they are.
// Covering test: test/cell-map-copy-rows.test.ts.
import { reFormula, type Sheet } from '../excel/xlsx';
import { formulas, isArray, refOf, unshare } from './cellGrow';
import { takeIn, takeRanges } from './cellGrowRefs';

/**
 * Makes the formulas of the sheet count `adds` new rows that went in directly below row `to`.
 * @param ws the sheet, after the rows went in
 * @param to the row the copy went below (0 = above the first row: nothing counts it)
 * @returns the formula cells (places after the copy) that may need a change and were not changed
 */
export function growTotals(ws: Sheet, to: number, adds: number): string[] {
  if (to < 1 || adds < 1) return [];
  try {
    unshare(ws);
  } catch {
    // a shared formula that cannot be read: the totals stay as they are
    return [];
  }
  // what the copy brought into the new rows does not count: a cell with a formula is copied empty
  const outside = formulas(ws).filter((fx) => fx.r <= to || fx.r > to + adds);
  return outside.flatMap((fx): string[] => {
    const grown = takeRanges(fx.f, to, adds, ws.name);
    const one = takeIn(fx.f, 'r', to, 1, ws.name);
    // the other ways to count row `to` (a term, a single cell) are not certain: the user sees them
    const unsure = one.left || one.f !== takeRanges(fx.f, to, 1, ws.name);
    if (grown !== fx.f && !isArray(fx)) reFormula(ws, refOf(fx), grown);
    return unsure || (grown !== fx.f && isArray(fx)) ? [refOf(fx)] : [];
  });
}
