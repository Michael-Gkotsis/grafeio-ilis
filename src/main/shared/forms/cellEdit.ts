// The row changes of a form of another unit that has a template map («Χάρτης προτύπου», step 2c).
//
// Purpose: `applyRowOps` does the row changes of a map (`RowOp` of core/excel-in/cellMap.ts) in a workbook in memory, in
//   the order the user made them: rows that go (a duty of the form the unit does not have) and copies of rows (a new duty,
//   a new state list, more rows in a list); a new row or column of the ΗΚΑΙ (step 4b) is done by cellGrow.ts.
//   `rowOpsRun` / `rowOpsBuffer` give the changed file for the picture of the screen «Χάρτης…».
// Does NOT: touch the unit's file on the disk, write a map cell (cellFill.ts does, after the changes), or decide which
//   rows change (the user does, on the screen).
// Owner layer: main (architecture), `shared/forms`.
// Why: @decision Michael 4/12 18:32: the new way must take new duties and state lists and lose a duty the form had
//   fixed. The export, the trial and the picture all run this one code, so a map cell always means the same row. What
//   cannot be done safely stops with `RowOpError` and nothing is written: a row with a formula is never deleted, and no
//   row is deleted on a sheet with Excel tables or comments.
// Covering test: test/cell-map-rows.test.ts.
import { copyAdds, type CopyOp, type RowOp } from '../../../core/excel-in/cellMap';
import { refAfter } from '../../../core/excel-in/cellMapShift';
import { Workbook, colName, copyLook, rowHasFormula, type Sheet } from '../excel/xlsx';
import { growLines } from './cellGrow';
import { growTotals } from './cellCopyTotals';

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
function copyBlock(ws: Sheet, wb: Workbook, op: CopyOp, growing: boolean): void {
  const { r, n, to } = op;
  const last = ws.lastRow();
  if (r + n - 1 > last) throw new RowOpError(missing(r, n));
  if (to > last) throw new RowOpError(missing(to, 1));
  const inside = ws.merges().filter((m) => m.r1 >= r && m.r2 <= r + n - 1);
  const grow = growing ? ws.merges().filter((m) => m.r1 < r && m.r2 === to) : [];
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
 * A copy with `times` (P-152): the block goes in `times` times, each directly below the one before, as `times` plain
 * copies. The copies come from the same source rows (they move down when they are below `to`).
 */
function copyRows(ws: Sheet, wb: Workbook, op: CopyOp): void {
  const growing = op.to === op.r + op.n - 1;
  for (const i of range(0, op.times || 1)) {
    const src = op.r > op.to ? op.r + i * op.n : op.r;
    copyBlock(ws, wb, { ...op, r: src, to: op.to + i * op.n }, growing);
  }
}

/** One change on the sheet; the cells with a formula the user must see (only a new row or column gives any). */
function runOp(ws: Sheet, wb: Workbook, op: RowOp): string[] {
  if (op.t === 'del') delRows(ws, wb, op);
  else if (op.t === 'hide') {
    // nothing moves: `hideIdleRows` hides these rows on the days the service has no seats (cellCopyHide.ts)
    return [];
  } else if (op.t === 'copy') {
    copyRows(ws, wb, op);
    // the totals that counted up to row `to` count the new rows too; the other formulas go to the notes
    return growTotals(ws, op.to, copyAdds(op));
  } else {
    try {
      return growLines(ws, wb, op);
    } catch (e) {
      throw new RowOpError(e instanceof Error ? e.message : String(e));
    }
  }
  return [];
}

/**
 * Does the changes of a map on its sheet, in order.
 * @param sheet the sheet of the map
 * @returns the cells with a formula the user must see (the app did not change it, or it is not certain that it counts
 *   the new row or column), as they are after all the changes
 * @throws RowOpError when a change cannot be done safely; the workbook must then not be saved
 */
export async function applyRowOps(wb: Workbook, sheet: string, ops: RowOp[] | undefined): Promise<string[]> {
  if (!ops?.length) return [];
  const ws = await wb.sheet(sheet).catch(() => null);
  if (!ws) throw new RowOpError('Το αρχείο δεν έχει φύλλο «' + sheet + '».');
  // every change counts the rows as they are after the changes before it; the notes so far follow their cells
  const notes = ops.reduce<string[]>(
    (sofar, op) => [...sofar.flatMap((ref) => refAfter(op, ref) || []), ...runOp(ws, wb, op)],
    [],
  );
  return [...new Set(notes)];
}

/**
 * The file with the changes done and the cells the user must see, for the screen «Χάρτης…».
 * @returns `tpl` itself when there is no change; `tpl` is never changed
 */
export async function rowOpsRun(tpl: Buffer, sheet: string, ops: RowOp[]): Promise<{ buf: Buffer; notes: string[] }> {
  if (!ops.length) return { buf: tpl, notes: [] };
  const wb = await Workbook.open(tpl);
  const notes = await applyRowOps(wb, sheet, ops);
  return { buf: await wb.save(), notes };
}

/** The file of `rowOpsRun` alone. */
export async function rowOpsBuffer(tpl: Buffer, sheet: string, ops: RowOp[]): Promise<Buffer> {
  return (await rowOpsRun(tpl, sheet, ops)).buf;
}
