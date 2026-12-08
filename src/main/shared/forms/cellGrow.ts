// «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ form of another unit (template map, step 4b): a new row or a new column.
//
// Purpose: `growLines` does one `row` / `col` change of a map (`GrowOp` of core/excel-in/cellMap.ts) in a workbook in
//   memory: `n` new rows directly below the rows `r`…`r+n-1` (a new rank), or `n` new columns right of the columns
//   `c`…`c+n-1` (a new state). The new line gets the look, the height or width, the merges and the formulas of the old
//   line written for the new place (`ownRefs`); texts and numbers are not copied. The formulas of the sheet that count
//   the old line count the new one too (`takeIn`); merges that end at the old line and the print area grow.
// Does NOT: touch the unit's file on the disk (`applyRowOps` in cellEdit.ts calls this before the map cells are
//   written), change a formula of another sheet, or extend conditional formats and data validations.
// Owner layer: main (architecture), `shared/forms`.
// Why: @decision Michael 4/12: a form of another unit must be extendable, and the unit's file never changes. A total
//   that does not count the new line would make the form wrong without a sign, so every formula the app cannot change
//   with certainty goes to the notes and the screen «Χάρτης…» shows its cell to the user. Shared formulas (a drag in
//   Excel) become plain first, so that every cell has its own formula.
//   Ported from main (step 4b, src/main/cellGrow.ts).
// Covering test: test/cell-map-grow.test.ts.
import type { GrowOp } from '../../../core/excel-in/cellMap';
import { colName, copyLook, insertCols, reFormula, unesc, type Sheet, type Workbook } from '../excel/xlsx';
import { ownRefs, shiftAll, takeIn, type Dim } from './cellGrowRefs';

export { ownRefs, shiftAll, takeIn } from './cellGrowRefs';

/** A merge of the sheet (rows and columns from 1). */
type Merge = ReturnType<Sheet['merges']>[number];
/** A cell by row and column (from 1). */
interface At {
  r: number;
  c: number;
}
/** A cell with a formula: the attributes of its `<f>` tag and the formula text. */
interface Fx extends At {
  attrs: string;
  f: string;
}
/** The lines one change takes: the old lines `first`…`last` and how many new ones go next to them. */
interface Span {
  dim: Dim;
  first: number;
  last: number;
  n: number;
}

const F_RE = /<f(\s[^>]*)?(?:\/>|>([\s\S]*?)<\/f>)/;
export const refOf = (at: At): string => colName(at.c) + at.r;
const range = (from: number, count: number): number[] => Array.from({ length: count }, (_, i) => from + i);
export const isArray = (fx: Fx): boolean => /\st="(array|dataTable)"/.test(fx.attrs);

export function formulas(ws: Sheet): Fx[] {
  return [...ws.cells()].flatMap((cell): Fx[] => {
    const m = cell.inner.includes('<f') ? F_RE.exec(cell.inner) : null;
    return m ? [{ r: cell.r, c: cell.c, attrs: m[1] || '', f: unesc(m[2] || '') }] : [];
  });
}

/**
 * The shared formulas of the sheet become plain: every cell gets the formula of the first cell of its group, written
 * for its own place (what Excel computes by itself).
 */
export function unshare(ws: Sheet): void {
  const shared = formulas(ws).filter((fx) => /\st="shared"/.test(fx.attrs));
  const group = (fx: Fx): string => (/\ssi="(\d+)"/.exec(fx.attrs) || ['', ''])[1];
  const master = (fx: Fx): Fx | undefined => shared.find((one) => one.f && group(one) === group(fx));
  const plain = shared.map((fx) => {
    const first = master(fx);
    return { fx, f: fx.f || (first ? shiftAll(first.f, fx.r - first.r, fx.c - first.c) : null) };
  });
  const bad = plain.find((one) => one.f == null);
  if (bad) throw new Error('Το κελί ' + refOf(bad.fx) + ' έχει κοινό τύπο που δεν διαβάζεται.');
  for (const one of plain) reFormula(ws, refOf(one.fx), one.f as string);
}

/** «Η γραμμή 9», «Οι γραμμές 9–10», «Η στήλη C», «Οι στήλες C–D». */
function linesText(span: Span): string {
  const name = (line: number): string => (span.dim === 'r' ? String(line) : colName(line));
  const one = span.dim === 'r' ? 'Η γραμμή ' : 'Η στήλη ';
  const many = span.dim === 'r' ? 'Οι γραμμές ' : 'Οι στήλες ';
  return span.n === 1 ? one + name(span.first) : many + name(span.first) + '–' + name(span.last);
}

/** The new lines go in right after the old ones, with their look and their height or width. */
function insertLines(ws: Sheet, wb: Workbook, span: Span): void {
  const { dim, first, last, n } = span;
  if (dim === 'r') {
    ws.insertRows(last, n, first, wb);
    // ordered: each new row takes the look of its own old row
    for (const i of range(0, n)) copyLook(ws, first + i, last + 1 + i);
    return;
  }
  const styled = [...ws.cells()].filter((cell) => cell.c >= first && cell.c <= last && cell.s != null);
  const widths = range(first, n).map((c) => ws.colWidth(c));
  if (!insertCols(ws, last, n, first, wb))
    throw new Error('Το φύλλο έχει πίνακα του Excel: η εφαρμογή δεν βάζει νέα στήλη.');
  for (const cell of styled) ws.setStyle(colName(cell.c + n) + cell.r, cell.s as number);
  // insertCols gave every new column the width of the first old one
  for (const i of range(1, n - 1)) ws.setColWidth(last + 1 + i, widths[i]);
}

/**
 * Merges: the ones the insert copied from the first old line go, and the new lines get the same merges as the old
 * ones; a merge that ended at the old line (a group heading) goes on to the new line.
 * @param inside the merges that were whole inside the old lines, read before the insert
 * @param ending the merges that started before the old lines and ended at the last one, read before the insert
 */
function fixMerges(ws: Sheet, span: Span, inside: Merge[], ending: Merge[]): void {
  const { dim, last, n } = span;
  const lo = (m: Merge): number => (dim === 'r' ? m.r1 : m.c1);
  const hi = (m: Merge): number => (dim === 'r' ? m.r2 : m.c2);
  const ref = (m: Merge, a: number, b: number): string =>
    dim === 'r'
      ? colName(m.c1) + (m.r1 + a) + ':' + colName(m.c2) + (m.r2 + b)
      : colName(m.c1 + a) + m.r1 + ':' + colName(m.c2 + b) + m.r2;
  for (const m of ws.merges().filter((x) => lo(x) > last && hi(x) <= last + n)) ws.removeMerge(m);
  for (const m of ending) {
    ws.removeMerge(m);
    ws.addMerge(ref(m, 0, n));
  }
  for (const m of inside) ws.addMerge(ref(m, n, n));
}

/**
 * Formulas: first the ones outside the old lines count the new lines too, then the formulas of the old lines are
 * written for the new lines.
 * @param down only for a new row: the formulas of the old row are written into the new one as the «fill down» of Excel
 *   does (every reference with no $ one row lower)
 * @returns the cells the user must see
 */
function fixFormulas(ws: Sheet, span: Span, down: boolean): string[] {
  const { dim, first, last, n } = span;
  const lineOf = (at: At): number => (dim === 'r' ? at.r : at.c);
  const own = (at: At): boolean => lineOf(at) >= first && lineOf(at) <= last;
  // what the insert brought into the new lines does not count: their formulas are written below
  const all = formulas(ws).filter((fx) => lineOf(fx) <= last || lineOf(fx) > last + n);
  const outside = all
    .filter((fx) => !own(fx))
    .flatMap((fx): string[] => {
      const taken = takeIn(fx.f, dim, first, n, ws.name);
      // an array formula is never rewritten: when it should change, the user sees it
      if (isArray(fx)) return taken.f !== fx.f ? [refOf(fx)] : [];
      if (taken.f !== fx.f) reFormula(ws, refOf(fx), taken.f);
      return taken.left ? [refOf(fx)] : [];
    });
  const fresh = all.filter(own).flatMap((fx): string[] => {
    const to = refOf(dim === 'r' ? { r: fx.r + n, c: fx.c } : { r: fx.r, c: fx.c + n });
    if (isArray(fx)) return [to];
    if (down && dim === 'r') {
      const filled = shiftAll(fx.f, n, 0);
      if (filled != null) ws.setFormula(to, filled);
      return filled == null ? [to] : [];
    }
    const mine = ownRefs(fx.f, dim, first, n, ws.name);
    ws.setFormula(to, mine.f);
    return mine.other ? [to] : [];
  });
  return [...outside, ...fresh];
}

/** The print area that ended at the old line takes the new lines too. */
function growPrint(ws: Sheet, wb: Workbook, span: Span): void {
  if (span.dim === 'r') {
    if (wb.printLastRow(ws.name) === span.last) wb.printDownTo(ws.name, span.last + span.n);
    return;
  }
  if (wb.printLastCol(ws.name) === span.last) wb.printWidenTo(ws.name, span.last + span.n);
}

/**
 * Does one «new row» or «new column» on the sheet.
 * @param down only for a new row: the formulas of the old row are written into the new one as the «fill down» of Excel
 *   does (every reference with no $ one row lower, =A9+1 → =A10+1). A name list grows this way at the export
 *   (cellListGrow.ts); without it the rule of the «new row» of the ΗΚΑΙ applies (`ownRefs`).
 * @returns the cells with a formula the user must see (places after the change)
 * @throws Error with a Greek message for the user when the change cannot be done (cellEdit.ts makes it a `RowOpError`)
 */
export function growLines(ws: Sheet, wb: Workbook, op: GrowOp, down = false): string[] {
  const dim: Dim = op.t === 'row' ? 'r' : 'c';
  const first = op.t === 'row' ? op.r : op.c;
  const span: Span = { dim, first, last: first + op.n - 1, n: op.n };
  if (span.last > (dim === 'r' ? ws.lastRow() : ws.lastCol()))
    throw new Error(linesText(span) + ' δεν υπάρχ' + (op.n === 1 ? 'ει' : 'ουν') + ' στο φύλλο.');
  unshare(ws);
  const lo = (m: Merge): number => (dim === 'r' ? m.r1 : m.c1);
  const hi = (m: Merge): number => (dim === 'r' ? m.r2 : m.c2);
  const inside = ws.merges().filter((m) => lo(m) >= first && hi(m) <= span.last);
  const ending = ws.merges().filter((m) => lo(m) < first && hi(m) === span.last);
  insertLines(ws, wb, span);
  fixMerges(ws, span, inside, ending);
  const notes = fixFormulas(ws, span, down);
  // ordered: the first text that lands on a formula stops the change
  for (const [ref, text] of op.put || []) {
    if (ws.formula(ref) != null)
      throw new Error(
        'Το κελί ' +
          ref +
          ' της νέας ' +
          (dim === 'r' ? 'γραμμής' : 'στήλης') +
          ' έχει τύπο: το κείμενο δεν μπαίνει εκεί.',
      );
    ws.set(ref, text);
  }
  growPrint(ws, wb, span);
  return notes;
}
