// The second sheet of the Excel form of an office with no app: «ΣΤΡΑΤΙΩΤΕΣ» (L6.6).
//
// Purpose: `addListSheet` writes the title, the hint, the headings, the soldiers of the list kept from the last take (so the clerk only
//   changes what changed) and empty rows up to `LIST_MAX`. Every data cell is unlocked text; ΚΑΤΑΣΤΑΣΗ is a list of 3 words.
// Does NOT: make the first sheet or the hidden one (main/excelForm.ts), read the sheet back (features/org/formTake.ts) or choose the rows.
// Owner layer: main (architecture); needs ExcelJS, so it is loaded only through `formBook` inside the excel bundle.
// Why: the sheet is protected with NO password like ΔΥΝΑΜΗ. ΑΣΜ keeps its leading zeros because every cell is text ('@'). The rows
//   are written in CAPITALS (rule 2); the hint line is a sentence for the clerk and is not a paper of the unit.
// Covering test: test/levels-noapp-list.test.ts.
import {
  LIST_COLS,
  LIST_FIRST_ROW,
  LIST_HINT,
  LIST_MAX,
  LIST_SHEET,
  LIST_STATES,
  stateWord,
  type ListRow,
} from '../core/org';
import { border, GREY, type lookOf } from './excelKit';

const WIDTHS = [14, 12, 24, 20, 16];

/** What the sheet is made of: its title (already in capitals) and the soldiers kept from the last take. */
export interface ListInput {
  title: string;
  rows: readonly ListRow[];
}

/** Adds the sheet to `wb` (called by `formBook` only when the form has the list). */
export async function addListSheet(
  wb: import('exceljs').Workbook,
  look: ReturnType<typeof lookOf>,
  list: ListInput,
): Promise<void> {
  const { al, FT } = look;
  const W = LIST_COLS.length;
  const ws = wb.addWorksheet(LIST_SHEET, {
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
    views: [{ state: 'frozen', ySplit: LIST_FIRST_ROW - 1 }],
  });
  ws.mergeCells(1, 1, 1, W);
  const title = ws.getCell(1, 1);
  title.value = list.title;
  title.font = FT.title;
  title.alignment = { horizontal: 'center' };
  ws.mergeCells(2, 1, 2, W);
  const hint = ws.getCell(2, 1);
  hint.value = LIST_HINT;
  hint.font = FT.data;
  hint.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  ws.getRow(2).height = 34;
  for (const [c, head] of LIST_COLS.entries()) {
    const cell = ws.getRow(LIST_FIRST_ROW - 1).getCell(c + 1);
    cell.value = head;
    cell.font = FT.head;
    cell.border = border;
    cell.alignment = { ...al, wrapText: true };
    cell.fill = GREY.we;
    ws.getColumn(c + 1).width = WIDTHS[c];
  }
  for (let n = 0; n < LIST_MAX; n++) {
    const row = ws.getRow(LIST_FIRST_ROW + n);
    const mine = list.rows[n];
    const values = mine ? [mine.asm, mine.rank, mine.last, mine.first, stateWord(mine.state)] : [];
    for (let c = 0; c < W; c++) {
      const cell = row.getCell(c + 1);
      cell.numFmt = '@';
      cell.font = FT.data;
      cell.border = border;
      cell.alignment = al;
      cell.protection = { locked: false };
      if (values[c] !== undefined) cell.value = values[c];
    }
    row.getCell(W).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"' + LIST_STATES.join(',') + '"'],
      showErrorMessage: true,
      errorStyle: 'stop',
      errorTitle: 'Λάθος κατάσταση',
      error: 'Διάλεξε ' + LIST_STATES.join(', ') + '.',
    };
  }
  // no password, like ΔΥΝΑΜΗ: the clerk can still unprotect the sheet
  await ws.protect('', { formatCells: true, formatColumns: true, formatRows: true });
}
