// The Excel «ΑΝΑΛΥΣΗ …» of a ready analysis: one sheet per part, the table and the picture of its chart.
//
// Purpose: `analysisBook(title, parts, date, s)`: a NEW file; each sheet (A4 landscape, one page wide) has the title of the
//   analysis, the part title with the day, the heading row, the rows, a shaded «ΣΥΝΟΛΟ» row, and under the table the PNG
//   of the chart when the screen sent one. `analysisFileName` = «ΑΝΑΛΥΣΗ <ΤΙΤΛΟΣ> dd-mm-yyyy.xlsx».
// Does NOT: make a table (the screen does: the same rows it shows), draw a chart (the screen makes the PNG from its SVG),
//   write the file or read any data of an office (main/features/analysis/exportIpc.ts writes it).
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: rule 2: every text is in CAPITALS through `upperOrd` (an ordinal keeps its lowercase ending), dates dd/mm/yyyy.
// Covering test: test/excel-analysis.test.ts.
import type ExcelJS from 'exceljs';
import { dmy, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { safeName } from '../core/forms/fileNames';
import { upperOrd } from '../shared/text';
import type { AnalysisSheet } from '../shared/ipc/analysis';
import { fitBook, sheetSafe } from './xlsx';
import { border, GREY, lookOf, newBook, type Made } from './excelKit';

const SETUP = {
  paperSize: 9,
  orientation: 'landscape' as const,
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
  margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
};
/** The width of the picture in pixels; the height follows the ratio of the PNG. */
const PIC_W = 640;
const HEAD_ROW = 3;

/** «ΑΝΑΛΥΣΗ ΔΥΝΑΜΗ ΚΑΙ ΣΤΕΛΕΧΩΣΗ 15-12-2026.xlsx». */
export const analysisFileName = (title: string, date: ISODate): string =>
  safeName('ΑΝΑΛΥΣΗ ' + upperOrd(title) + ' ' + dmy(date).replace(/\//g, '-')) + '.xlsx';

/** The size of a PNG from its IHDR (width and height, 4 bytes each, from byte 16), or null when it is not a PNG. */
export function pngSize(base64: string): { w: number; h: number } | null {
  const b = Buffer.from(base64.slice(0, 48), 'base64');
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) return null;
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  return w > 0 && h > 0 ? { w, h } : null;
}

/** A name for each sheet: the part title in capitals, cut to 31 letters, with « (2)» when two parts say the same. */
export function sheetNames(titles: string[]): string[] {
  const used = new Set<string>();
  return titles.map((t) => {
    const base = sheetSafe(upperOrd(t)) || 'ΦΥΛΛΟ';
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) {
      const tail = ' (' + n + ')';
      name = base.slice(0, 31 - tail.length) + tail;
    }
    used.add(name.toLowerCase());
    return name;
  });
}

/** Writes the heading row, the rows and the total; returns the last used row. */
function fillTable(ws: ExcelJS.Worksheet, sh: AnalysisSheet, look: ReturnType<typeof lookOf>): number {
  const { al, FT } = look;
  const put = (r: number, cells: (string | number)[], font: Partial<ExcelJS.Font>, shade: boolean) => {
    for (const [i, v] of cells.entries()) {
      const c = ws.getRow(r).getCell(i + 1);
      const format = typeof v === 'number' ? (sh.colFormats?.[i] ?? sh.rowFormats?.[r - HEAD_ROW - 1]) : null;
      if (format) c.numFmt = format;
      c.value = typeof v === 'string' ? (v === '' ? null : upperOrd(v)) : v;
      c.font = font;
      c.border = border;
      c.alignment = i === 0 ? { ...al, horizontal: 'left' as const } : al;
      if (shade) c.fill = GREY.we;
    }
  };
  put(HEAD_ROW, sh.heads, FT.head, true);
  for (const [i, r] of sh.rows.entries()) put(HEAD_ROW + 1 + i, r, FT.data, false);
  const last = HEAD_ROW + sh.rows.length;
  if (sh.total) put(last + 1, ['ΣΥΝΟΛΟ', ...sh.total.slice(1)], FT.head, true);
  return sh.total ? last + 1 : last;
}

function addSheet(wb: ExcelJS.Workbook, name: string, title: string, day: string, sh: AnalysisSheet, s: AppState) {
  const look = lookOf(s);
  const ws = wb.addWorksheet(name, { pageSetup: SETUP });
  const cols = Math.max(2, sh.heads.length);
  ws.mergeCells(1, 1, 1, cols);
  const tc = ws.getCell(1, 1);
  tc.value = upperOrd(title);
  tc.font = look.FT.title;
  tc.alignment = { horizontal: 'center' };
  ws.mergeCells(2, 1, 2, cols);
  const pc = ws.getCell(2, 1);
  pc.value = upperOrd(sh.title) + ' · ' + (sh.span || day);
  pc.font = look.FT.head;
  pc.alignment = { horizontal: 'center' };
  const foot = fillTable(ws, sh, look);
  for (const [i, h] of sh.heads.entries()) {
    const col = sh.rows.map((r) => r[i]);
    ws.getColumn(i + 1).width = look.colWidth(i === 0 ? 22 : 10, h, [...col, sh.total?.[i]]);
  }
  ws.pageSetup.printTitlesRow = HEAD_ROW + ':' + HEAD_ROW;
  const size = sh.png ? pngSize(sh.png) : null;
  if (sh.png && size) {
    const id = wb.addImage({ base64: sh.png, extension: 'png' });
    ws.addImage(id, {
      tl: { col: 0, row: foot + 1 },
      ext: { width: PIC_W, height: Math.round((PIC_W * size.h) / size.w) },
    });
  }
}

/**
 * The book of a ready analysis: one sheet for each part, in order.
 * @param title the title of the analysis (the first row of every sheet)
 * @param parts the tables the screen shows; `png` = the chart as base64 PNG (no prefix), missing = table only
 * @param date the day of the numbers (ISO), also in the file name
 * @see test/excel-analysis.test.ts
 */
export async function analysisBook(title: string, parts: AnalysisSheet[], date: ISODate, s: AppState): Promise<Made> {
  const wb = newBook(date);
  const names = sheetNames(parts.map((p) => p.title));
  for (const [i, p] of parts.entries()) addSheet(wb, names[i], title, dmy(date), p, s);
  return {
    name: analysisFileName(title, date),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks: [],
  };
}
