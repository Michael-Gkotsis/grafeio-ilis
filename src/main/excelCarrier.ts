// The Excel package: ONE .xlsx that an office with no app reads, and an office with the app takes like a `.gil` (L6.2).
//
// Purpose: `carrierBook`: sheet 1 «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» (the paper of today: this office first, then the offices below),
//   sheet 2 «ΗΜΕΡΕΣ» (this office's own numbers for the last days) and the veryHidden data sheet `XL_DATA_SHEET` that holds
//   the package bytes as base64 text in cells.
// Does NOT: make the package, base64 or sha1 (main/features/org/xlSend.ts does), read the file back (xlTake.ts) or open any copy.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle (`excel()`).
// Why: every cell of the data sheet is written as a STRING: a part of base64 may start with «+» or «=» and Excel must never
//   read it as a number or a formula. The readable sheets are in CAPITALS (rule 2) with plain borders like the other papers.
//   `fitBook` is not run: it would cut or wrap the long text of the data sheet.
// @decision L6.2: the numbers of this office come first in sheet 1 (the reader above sees who sent it, then the offices below).
// Covering test: test/levels-xl-carrier.test.ts.
import type { OfficeRow, UnitSumLine } from '../core/org';
import { XL_DATA_SHEET } from '../core/org/xlCarrier';
import { dmy, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { upperOrd } from '../shared/text';
import { border, GREY, lookOf, newBook } from './excelKit';
import { addUnitSumSheet } from './excelUnitSum';
import { sheetSafe } from './xlsx';

/** What `carrierBook` writes. */
export interface CarrierInput {
  /** The state of this office (its settings give the look of the papers). */
  s: AppState;
  /** The day of the paper (ISO) and of the file's date. */
  date: ISODate;
  /** The name of this office. */
  name: string;
  /** This office first, then the offices below (the lines `unitSumTable` takes). */
  lines: UnitSumLine[];
  /** The own numbers of the last days, newest first. */
  days: { date: ISODate; row: OfficeRow }[];
  /** The rows of the data sheet (`carrierCells`). */
  cells: string[][];
}

const HEADS = ['ΗΜΕΡΟΜΗΝΙΑ', 'ΔΥΝΑΜΗ', 'ΑΠΟΝΤΕΣ', 'ΚΩΛΥΟΜΕΝΟΙ', 'ΔΙΑΘΕΣΙΜΟΙ', 'ΣΕ ΥΠΗΡΕΣΙΑ'];

/** The sheet «ΗΜΕΡΕΣ»: a title, the heading row and one row per day. */
function addDays(wb: ReturnType<typeof newBook>, i: CarrierInput): void {
  const { al, FT, colWidth } = lookOf(i.s);
  // one page wide, like the paper of sheet 1 (found by use: the last column went to a second page)
  const ws = wb.addWorksheet(sheetSafe('ΗΜΕΡΕΣ'), {
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });
  ws.mergeCells(1, 1, 1, HEADS.length);
  const tc = ws.getCell(1, 1);
  tc.value = 'ΗΜΕΡΕΣ ΤΟΥ ΓΡΑΦΕΙΟΥ: ' + upperOrd(i.name);
  tc.font = FT.title;
  tc.alignment = { horizontal: 'center' };
  const put = (r: number, vals: (string | number)[], font: typeof FT.head, shade: boolean) => {
    for (const [c, v] of vals.entries()) {
      const cell = ws.getRow(r).getCell(c + 1);
      cell.value = v;
      cell.font = font;
      cell.border = border;
      cell.alignment = al;
      if (shade) cell.fill = GREY.we;
    }
  };
  put(3, HEADS, FT.head, true);
  for (const [n, d] of i.days.entries()) {
    const r = d.row;
    put(4 + n, [dmy(d.date), r.total, r.apo, r.kol, r.avail, r.guardsN], FT.data, false);
  }
  for (const [c, head] of HEADS.entries()) {
    ws.getColumn(c + 1).width = colWidth(10, head, [c === 0 ? '00/00/0000' : '0000']);
  }
}

/** The data sheet: a very hidden sheet, every cell a string. */
function addData(wb: ReturnType<typeof newBook>, cells: string[][]): void {
  const ws = wb.addWorksheet(XL_DATA_SHEET, { state: 'veryHidden' });
  for (const [r, row] of cells.entries()) {
    for (const [c, v] of row.entries()) ws.getCell(r + 1, c + 1).value = String(v);
  }
}

/**
 * The Excel package: the two readable sheets and the hidden data sheet.
 * @see test/levels-xl-carrier.test.ts
 */
export async function carrierBook(i: CarrierInput): Promise<Buffer> {
  const wb = newBook(i.date);
  addUnitSumSheet(wb, i.s, i.lines, i.date);
  addDays(wb, i);
  addData(wb, i.cells);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
