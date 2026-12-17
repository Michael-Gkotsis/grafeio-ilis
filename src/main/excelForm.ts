// The Excel form an office with no app fills in and sends back (L6.3).
//
// Purpose: `formBook`: the visible sheet `XL_FORM_SHEET` (title, a hint line, the headings, one row per day; the clerk's cells are
//   unlocked and take only whole numbers 0..9999, ΔΙΑΘΕΣΙΜΟΙ is a formula, the sheet is protected with NO password) and the very
//   hidden sheet `_ΓΛ` that says who the form is for and from (`formMetaCells`).
// Does NOT: choose the days (`formLayout` in core/org/xlForm.ts does), read the form back (features/org/formTake.ts) or open any copy.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle (`excel()`).
// Why: the protection has no password, so a clerk who needs more room can still unprotect the sheet; only the cells that must stay
//   (the date and ΔΙΑΘΕΣΙΜΟΙ) are locked. Every hidden cell is a string, like the carrier sheet. The words are in CAPITALS (rule 2); the
//   hint line is a plain sentence for the clerk and is not a paper of the unit. `fitBook` is not run (one page wide is set here).
// @decision L6.3: ΔΙΑΘΕΣΙΜΟΙ is written as a formula for the clerk's eyes only; the take always recomputes it from ΔΥΝΑΜΗ − ΑΠΟΝΤΕΣ.
// Covering test: test/levels-noapp.test.ts.
import { FORM_AVAIL_COL, FORM_FILL_COLS, XL_FORM_SHEET } from '../core/org';
import type { ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { addListSheet, type ListInput } from './excelFormList';
import { border, GREY, lookOf, newBook } from './excelKit';

/** The first row of the days (the title, the hint, an empty row and the headings come first). */
export const FORM_FIRST_ROW = 5;
/** The hidden sheet of the form (the same name as the carrier's data sheet: the marker row inside says 'form' or 'carrier'). */
export const FORM_META_SHEET = '_ΓΛ';
/** The line under the title. */
export const FORM_HINT = 'Γράψε τα νούμερα κάθε μέρας στα άσπρα κελιά και στείλε πίσω αυτό το αρχείο.';

/** What `formBook` writes. */
export interface FormInput {
  s: AppState;
  /** The day of the file's properties (ISO). */
  date: ISODate;
  /** The title (already in capitals), the headings and one label for each day. */
  layout: { title: string; heads: string[]; rows: { label: string }[] };
  /** The rows of the hidden sheet (`formMetaCells`). */
  cells: string[][];
  /** L6.6: with it the form gets the second visible sheet «ΣΤΡΑΤΙΩΤΕΣ»; missing = the numbers-only form, byte for byte as before. */
  list?: ListInput;
}

const MAX_NUM = 9999;

/** One data row: the locked date, the four cells of the clerk (unlocked, whole numbers) and the formula of ΔΙΑΘΕΣΙΜΟΙ. */
function addDay(ws: import('exceljs').Worksheet, look: ReturnType<typeof lookOf>, r: number, label: string): void {
  const { al, FT } = look;
  const row = ws.getRow(r);
  for (let c = 0; c < FORM_FILL_COLS.length + 2; c++) {
    const cell = row.getCell(c + 1);
    cell.font = FT.data;
    cell.border = border;
    cell.alignment = al;
  }
  row.getCell(1).value = label;
  row.getCell(FORM_AVAIL_COL + 1).value = { formula: `IF(B${r}="","",B${r}-C${r})`, result: '' };
  for (const c of FORM_FILL_COLS) {
    const cell = row.getCell(c + 1);
    cell.protection = { locked: false };
    cell.dataValidation = {
      type: 'whole',
      operator: 'between',
      allowBlank: true,
      formulae: [0, MAX_NUM],
      showErrorMessage: true,
      errorStyle: 'stop',
      errorTitle: 'Λάθος αριθμός',
      error: `Γράψε έναν ακέραιο αριθμό από 0 ως ${MAX_NUM}.`,
    };
  }
}

/**
 * The form: the visible sheet and the hidden one.
 * @see test/levels-noapp.test.ts
 */
export async function formBook(i: FormInput): Promise<Buffer> {
  const wb = newBook(i.date);
  const look = lookOf(i.s);
  const { al, FT, colWidth } = look;
  const W = i.layout.heads.length;
  const ws = wb.addWorksheet(XL_FORM_SHEET, {
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
    views: [{ state: 'frozen', ySplit: FORM_FIRST_ROW - 1 }],
  });
  ws.mergeCells(1, 1, 1, W);
  const title = ws.getCell(1, 1);
  title.value = i.layout.title;
  title.font = FT.title;
  title.alignment = { horizontal: 'center' };
  ws.mergeCells(2, 1, 2, W);
  const hint = ws.getCell(2, 1);
  hint.value = FORM_HINT;
  hint.font = FT.data;
  hint.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  ws.getRow(2).height = 34;
  for (const [c, head] of i.layout.heads.entries()) {
    const cell = ws.getRow(FORM_FIRST_ROW - 1).getCell(c + 1);
    cell.value = head;
    cell.font = FT.head;
    cell.border = border;
    cell.alignment = { ...al, wrapText: true };
    cell.fill = GREY.we;
  }
  for (const [n, d] of i.layout.rows.entries()) addDay(ws, look, FORM_FIRST_ROW + n, d.label);
  for (const [c, head] of i.layout.heads.entries())
    ws.getColumn(c + 1).width = colWidth(10, head, [c === 0 ? '00/00/0000' : '0000']);
  // no password: the clerk can still unprotect the sheet, and can change the width of the columns and the look of the cells
  await ws.protect('', { formatCells: true, formatColumns: true, formatRows: true });
  if (i.list) await addListSheet(wb, look, i.list);
  const meta = wb.addWorksheet(FORM_META_SHEET, { state: 'veryHidden' });
  for (const [r, row] of i.cells.entries())
    for (const [c, v] of row.entries()) meta.getCell(r + 1, c + 1).value = String(v);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
