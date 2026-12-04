// The row changes of a form of another unit that has a template map («Χάρτης προτύπου», step 2c).
//
// Purpose: `applyRowOps` does the row changes of a map (`RowOp` of core/excel-in/cellMap.ts) in a workbook in memory, in
//   the order the user made them: rows that go (a duty of the form the unit does not have) and copies of rows (a new duty,
//   a new state list, more rows in a list). `rowOpsBuffer` gives the changed file for the picture of the screen «Χάρτης…».
// Does NOT: touch the unit's file on the disk, write a map cell (cellFill.ts does, after the changes), or decide which
//   rows change (the user does, on the screen).
// Owner layer: main (architecture), `shared/forms`.
// Why: @decision Michael 4/12 18:32: the new way must take new duties and state lists and lose a duty the form had
//   fixed. The export, the trial and the picture all run this one code, so a map cell always means the same row. What
//   cannot be done safely stops with `RowOpError` and nothing is written: a row with a formula is never deleted, and no
//   row is deleted on a sheet with Excel tables or comments.
// Covering test: test/cell-map-rows.test.ts.
import type { RowOp } from '../../../core/excel-in/cellMap';
import { Workbook, colName, copyLook, rowHasFormula, type Sheet } from '../excel/xlsx';

/** A row change that cannot be done safely. The message is Greek, for the user. */
export class RowOpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RowOpError';
  }
}

const range = (from: number, count: number): number[] => Array.from({ length: count }, (_, i) => from + i);
const missing = (r: number, n: number): string =>
  n === 1
    ? 'Η γραμμή ' + r + ' δεν υπάρχει στο φύλλο.'
    : 'Οι γραμμές ' + r + '–' + (r + n - 1) + ' δεν υπάρχουν στο φύλλο.';

/**
 * Deletes the rows `r`…`r+n-1`, from the bottom up. A merged cell that starts inside them and goes on below keeps its
 * text: it moves to the next row.
 */
function delRows(ws: Sheet, wb: Workbook, op: RowOp & { t: 'del' }): void {
  const last = op.r + op.n - 1;
  if (last > ws.lastRow()) throw new RowOpError(missing(op.r, op.n));
  const withFormula = range(op.r, op.n).find((r) => rowHasFormula(ws, r));
  if (withFormula != null)
    throw new RowOpError('Η γραμμή ' + withFormula + ' έχει τύπο: η εφαρμογή δεν σβήνει γραμμή με τύπο.');
  const cut = ws.merges().filter((m) => m.r1 >= op.r && m.r1 <= last && m.r2 > last);
  // ordered: every merged label is moved before its row goes
  for (const m of cut) {
    const raw = ws.raw(colName(m.c1) + m.r1);
    if (raw) ws.setRaw(colName(m.c1) + (last + 1), { t: raw.t, inner: raw.inner });
  }
  // ordered: bottom up, so the row numbers above stay right; the first refusal stops everything
  for (const r of range(op.r, op.n).reverse())
    if (!ws.deleteRow(r, wb, true))
      throw new RowOpError('Το φύλλο έχει πίνακες ή σχόλια του Excel: η εφαρμογή δεν σβήνει γραμμές του.');
}

/**
 * Puts a copy of the rows `r`…`r+n-1` below row `to`: the height and the look of every cell, the merges that are whole
 * inside the rows, the texts and the numbers. A cell with a formula is copied empty (the formula counts its own row).
 * A merge that passes through row `to` grows (`insertRows`). So does a merge that starts above the rows and ends on
 * their last row when the copy goes right below them (the label of a list): the list gets more rows.
 */
function copyRows(ws: Sheet, wb: Workbook, op: RowOp & { t: 'copy' }): void {
  const { r, n, to } = op;
  const last = ws.lastRow();
  if (r + n - 1 > last) throw new RowOpError(missing(r, n));
  if (to > last) throw new RowOpError(missing(to, 1));
  const inside = ws.merges().filter((m) => m.r1 >= r && m.r2 <= r + n - 1);
  const grow = to === r + n - 1 ? ws.merges().filter((m) => m.r1 < r && m.r2 === to) : [];
  const cells = [...ws.cells()]
    .filter((cell) => cell.r >= r && cell.r < r + n && cell.inner && !cell.inner.includes('<f'))
    .map((cell) => ({ r: cell.r, c: cell.c, t: cell.t, inner: cell.inner }));
  ws.insertRows(to, n, r, wb);
  // where a copied row is now, and the new row of its copy
  const now = (row: number): number => (row > to ? row + n : row);
  const copyOf = (row: number): number => to + 1 + (row - r);
  // ordered: each new row takes the look of its own source row, without the merges insertRows brought from the first one
  for (const row of range(r, n)) {
    copyLook(ws, now(row), copyOf(row));
    for (const m of ws.merges().filter((x) => x.r1 === copyOf(row) && x.r2 === copyOf(row))) ws.removeMerge(m);
  }
  for (const m of grow) {
    ws.removeMerge(m);
    ws.addMerge(colName(m.c1) + m.r1 + ':' + colName(m.c2) + (m.r2 + n));
  }
  for (const m of inside) ws.addMerge(colName(m.c1) + copyOf(m.r1) + ':' + colName(m.c2) + copyOf(m.r2));
  for (const cell of cells) ws.setRaw(colName(cell.c) + copyOf(cell.r), { t: cell.t, inner: cell.inner });
}

/**
 * Does the row changes of a map on its sheet, in order.
 * @param sheet the sheet of the map
 * @throws RowOpError when a change cannot be done safely; the workbook must then not be saved
 */
export async function applyRowOps(wb: Workbook, sheet: string, ops: RowOp[] | undefined): Promise<void> {
  if (!ops?.length) return;
  const ws = await wb.sheet(sheet).catch(() => null);
  if (!ws) throw new RowOpError('Το αρχείο δεν έχει φύλλο «' + sheet + '».');
  // ordered: each change counts the rows as they are after the changes before it
  for (const op of ops) {
    if (op.t === 'del') delRows(ws, wb, op);
    else copyRows(ws, wb, op);
  }
}

/**
 * The file with the row changes done, for the picture and the texts of the screen «Χάρτης…».
 * @returns `tpl` itself when there is no change; `tpl` is never changed
 */
export async function rowOpsBuffer(tpl: Buffer, sheet: string, ops: RowOp[]): Promise<Buffer> {
  if (!ops.length) return tpl;
  const wb = await Workbook.open(tpl);
  await applyRowOps(wb, sheet, ops);
  return wb.save();
}
