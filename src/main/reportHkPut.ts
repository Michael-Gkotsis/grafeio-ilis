// Writes one cell of a «ΗΚΑΙ» table of «Έντυπα» (PC.6d1): a number, a formula of Excel, or bold letters for a total row.
//
// Purpose: `hkPut` is the one step `fillSheet` (main/reports.ts) takes for the cell of a blank table; a column with no `hkx` is
//   written as before, so every other Έντυπο stays byte-identical. A column with `hNow` (a comparison of «Αναλύσεις»)
//   also gets its heading here.
// Does NOT: count anything (core/hkai/hkTable.ts and core/reports/hkResolve.ts did), pick the row or find the table.
// Owner layer: main (a thin step over the xlsx engine). Why: `fillSheet` is over the function-size ratchet, so the step lives here.
//   A formula is written only into a cell of a file the app made (the template of the form builder); `Sheet.set` refuses a cell
//   that already has a formula, so the file of a user is never changed here.
// Formula words: `@i.j` = the cell of the table column i (0 = the label) in row j of the table; `SUM(@3.0:@3.4)` needs no other
//   rule because the engine writes the formula as typed, without «=».
// An own-field column (L3.8) gets the look of its type here too.
// Covering tests: test/pc6d-hk-paper.test.ts, test/of-s3a-columns.test.ts.
import type { RepCol } from '../core/model/reportTypes';
import type { AppState } from '../core/model/state';
import { ownDecimals, typeOf } from '../core/people/ownFields';
import { OWN_KEY, isOwnKey } from '../core/reports/ownCols';
import { cutSample } from '../shared/repPage';
import { colName, type Sheet, type Workbook } from './xlsx';

/** The formula with its words `@i.j` turned into addresses; null when a column does not exist (the number is written instead). */
export function hkFormula(f: string, cols: RepCol[], first: number): string | null {
  const data = cols.filter((c) => c.f !== 'aa');
  let ok = true;
  const text = f.replace(/@(\d+)\.(\d+)/g, (_m, i: string, j: string) => {
    const c = data[Number(i)];
    if (!c) ok = false;
    return c ? colName(c.c) + (first + Number(j)) : '';
  });
  return ok ? text : null;
}

/**
 * Writes `v` (the text the blank table gives) into `ref`, the way the ΗΚΑΙ table of this column says.
 * @param c the column: `c.o.hkx` has the numbers, the formulas and the bold rows; without it the cell is written as always
 * @param cols the columns of the table, `first` its first data row, `j` the row of the table
 */
export async function hkPut(
  wb: Workbook,
  ws: Sheet,
  ref: string,
  v: string | number | null,
  c: RepCol,
  cols: RepCol[],
  first: number,
  j: number,
  s: AppState,
): Promise<void> {
  // a compared column names its thing on the day of the paper; the heading is the row above the first data row
  if (j === 0 && c.o?.hNow) ws.set(colName(c.c) + (first - 1), c.o.hNow);
  const x = c.o?.hkx;
  if (!x) {
    ws.set(ref, v);
    if (c.o?.dot && typeof v === 'number') ws.setStyle(ref, await wb.like(ws.style(ref), { fmt: '#,##0' }));
    return ownLook(wb, ws, ref, v, c.f, s);
  }
  const f = x.f?.[j] ? hkFormula(x.f[j]!, cols, first) : null;
  const n = x.n?.[j];
  if (f) ws.setFormula(ref, f);
  else if (n != null) ws.setNumber(ref, n);
  else ws.set(ref, v);
  if (x.b?.includes(j)) ws.setStyle(ref, await wb.like(ws.style(ref), { b: true }));
}

// an own «Αριθμός» column shows the decimals of its field; a «Πολλές γραμμές» one wraps (the row grows, not the column)
async function ownLook(
  wb: Workbook,
  ws: Sheet,
  ref: string,
  v: string | number | null,
  key: string,
  s: AppState,
): Promise<void> {
  const f = isOwnKey(key) && v !== null ? (s.ownFields || []).find((x) => OWN_KEY + x.id === key) : undefined;
  if (!f) return;
  if (typeOf(f) === 'long') {
    ws.setStyle(ref, await wb.like(ws.style(ref), { wrap: true }));
    wb.widen = false;
    return;
  }
  const places = typeof v === 'number' ? ownDecimals(f) : 0;
  if (places) ws.setStyle(ref, await wb.like(ws.style(ref), { fmt: places === 1 ? '0.0' : '0.00' }));
}

/**
 * The rows of a table for the picture of the form page: the first `n`, but a «ΗΚΑΙ» table (a column with `o.hkx`)
 * is never cut, because its total rows are at the end and a cut would lose them.
 */
export const hkCut = <T>(rows: T[], cols: RepCol[], n: number): T[] =>
  cols.some((c) => c.o?.hkx) ? rows : cutSample(rows, n);
