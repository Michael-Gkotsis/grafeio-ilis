// The Excel paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» of one day: the numbers of the offices below this one.
//
// Purpose: `unitSumBook`, `addUnitSumSheet` (the sheet alone, also used by the Excel package): a NEW file, one sheet (A4 landscape, one page wide): the title, the heading row, one row per
//   office, and the «ΣΥΝΟΛΟ» row.
// Does NOT: compute the cells (core/org/unitSum.ts does), read the copies of the offices (the IPC handler does) or write the file.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: a unit or a brigade sends this one paper up; all texts are CAPITALS (rule 2), dates dd/mm/yyyy.
// @decision Michael 15/12: an office with no copy has «ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ» in one merged cell over its five numbers.
// Covering test: test/levels-paper.test.ts.
import type ExcelJS from 'exceljs';
import type { ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { fileNameOf } from '../shared/fileNames';
import { unitSumTable, type UnitSumLine, type UnitSumTable } from '../core/org';
import { fitBook, sheetSafe } from './xlsx';
import { border, GREY, lookOf, newBook, type Made } from './excelKit';

const W = 8; // Α/Α, office, five numbers, ΣΤΟΙΧΕΙΑ ΤΗΣ
const HEAD = 3; // the row of the headings
const SETUP = {
  paperSize: 9,
  orientation: 'landscape' as const,
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
  margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
};

/** Writes the heading row, the office rows and the total; returns the last used row. */
function fill(ws: ExcelJS.Worksheet, t: UnitSumTable, { al, FT }: ReturnType<typeof lookOf>): number {
  const put = (r: number, cells: (string | number)[], font: Partial<ExcelJS.Font>, shade?: boolean) => {
    for (const [i, v] of cells.entries()) {
      const c = ws.getRow(r).getCell(i + 1);
      c.value = v === '' ? null : v;
      c.font = font;
      c.border = border;
      c.alignment = i === 1 ? { ...al, horizontal: 'left' as const } : al;
      if (shade) c.fill = GREY.we;
    }
  };
  put(HEAD, t.heads, FT.head, true);
  for (const [i, r] of t.rows.entries()) {
    put(HEAD + 1 + i, r.cells, FT.data);
    // an office with no copy: its words stand over the five number cells
    if (r.noData) ws.mergeCells(HEAD + 1 + i, 3, HEAD + 1 + i, 7);
  }
  const last = HEAD + t.rows.length;
  if (t.total) put(last + 1, t.total, FT.head, true);
  return t.total ? last + 1 : last;
}

/**
 * Adds the sheet «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» (title, headings, a row per office, total) to `wb`; returns the sheet and its last row.
 * Shared by `unitSumBook` and the Excel package (`excelCarrier.ts`), so both papers show the same table.
 */
export function addUnitSumSheet(wb: ExcelJS.Workbook, s: AppState, lines: UnitSumLine[], date: ISODate) {
  const look = lookOf(s);
  const t = unitSumTable(lines, date);
  const ws = wb.addWorksheet(sheetSafe('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ'), { pageSetup: SETUP });
  ws.mergeCells(1, 1, 1, W);
  const tc = ws.getCell(1, 1);
  tc.value = t.title;
  tc.font = look.FT.title;
  tc.alignment = { horizontal: 'center' };
  const foot = fill(ws, t, look);
  const { colWidth } = look;
  const widths = [4, 22, 10, 10, 12, 12, 10, 14];
  for (const [i, w] of widths.entries()) {
    const col = t.rows.map((r) => r.cells[i]).filter((v) => i !== 2 || typeof v === 'number');
    ws.getColumn(i + 1).width = colWidth(w, t.heads[i], [...col, t.total?.[i]]);
  }
  ws.pageSetup.printTitlesRow = HEAD + ':' + HEAD;
  return { ws, foot };
}

/**
 * The book «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» for `date`, from the lines of the offices below (`orgRows`).
 * @param lines one per office, in the order of the org file; `row` null = no copy
 * @param date the day of the numbers, also the day of the file name
 * @see test/levels-paper.test.ts
 */
export async function unitSumBook(s: AppState, lines: UnitSumLine[], date: ISODate): Promise<Made> {
  const wb = newBook(date);
  const { ws, foot } = addUnitSumSheet(wb, s, lines, date);
  return {
    name: fileNameOf(s.settings, 'unitSum', date),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks: [{ sheet: ws.name, key: 'main', head: [], date: [], title: ['A1'], foot, cols: W }],
  };
}
