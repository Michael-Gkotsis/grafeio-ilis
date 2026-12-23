// The Excel «ΑΝΑΛΥΣΗ …» of a ready analysis: one sheet per part, the table and the picture of its chart.
//
// Purpose: `analysisBook(title, parts, date, s)`: a NEW file; each sheet (A4 landscape, one page wide) has the title of the
//   analysis, the part title with the day, the heading row, the rows, a shaded «ΣΥΝΟΛΟ» row, and under the table the PNG
//   of the chart when the screen sent one. A part of the table page may also have lines under the title (`notes`), number
//   formats and the sheet «ΤΙ ΣΗΜΑΙΝΕΙ» (`meanings`); without them the file is as before. `analysisFileName` = «ΑΝΑΛΥΣΗ <ΤΙΤΛΟΣ> dd-mm-yyyy.xlsx».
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
import { MEANING_HEADS } from '../core/tableview/meanings';
import type { AnalysisSheet } from '../shared/ipc/analysis';
import { fitBook, sheetSafe } from './xlsx';
import { border, GREY, lookOf, newBook, type Made } from './excelKit';
import { lineH, linesOf } from './textfit';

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
/** The height of a row with no height of its own (15 pt). */
const ROW_PX = 20;
const HEAD_ROW = 3;
/** The room of one printed page in pixels: A4 landscape (11.69 x 8.27 in) without the margins of `SETUP`, 96 px an inch. */
const PAGE = { w: 1064, h: 717 };
const MEAN_SHEET = 'ΤΙ ΣΗΜΑΙΝΕΙ';
/** Widths of the four columns of «ΤΙ ΣΗΜΑΙΝΕΙ», in characters (A4 portrait, one page wide). */
const MEAN_WIDTHS = [20, 30, 32, 26];
const MEAN_SETUP = { ...SETUP, orientation: 'portrait' as const };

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

/**
 * The height (pt) a wrapped text needs in a column of `chars` Excel characters (7 px each), from the widths of its
 * letters: whole words go to the next line, as the cell wraps them.
 */
export function textHeight(text: string, font: Partial<ExcelJS.Font>, chars: number): number {
  const f = { name: font.name ?? 'Arial', sz: font.size ?? 10, b: !!font.bold };
  // 6 px = the space Excel keeps at the two sides of a cell
  return linesOf(upperOrd(text), f, chars * 7 - 6, true) * lineH(f) + 4;
}

/** Writes the heading row, the rows and the total; returns the last used row. */
function fillTable(ws: ExcelJS.Worksheet, sh: AnalysisSheet, look: ReturnType<typeof lookOf>, head: number): number {
  const { al, FT } = look;
  const put = (
    r: number,
    cells: (string | number)[],
    font: Partial<ExcelJS.Font>,
    shade: boolean,
    formats?: string[],
  ) => {
    for (const [i, v] of cells.entries()) {
      const c = ws.getRow(r).getCell(i + 1);
      c.value = typeof v === 'string' ? (v === '' ? null : upperOrd(v)) : v;
      if (formats?.[i] && typeof v === 'number') c.numFmt = formats[i];
      c.font = font;
      c.border = border;
      c.alignment = i === 0 ? { ...al, horizontal: 'left' as const } : al;
      if (shade) c.fill = GREY.we;
    }
  };
  put(head, sh.heads, FT.head, true);
  for (const [i, r] of sh.rows.entries()) put(head + 1 + i, r, FT.data, false, sh.formats?.[i]);
  const last = head + sh.rows.length;
  if (sh.total) put(last + 1, ['ΣΥΝΟΛΟ', ...sh.total.slice(1)], FT.head, true, sh.totalFormats);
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
  const notes = sh.notes ?? [];
  const head = HEAD_ROW + notes.length;
  const foot = fillTable(ws, sh, look, head);
  for (const [i, h] of sh.heads.entries()) {
    const col = sh.rows.map((r) => r[i]);
    ws.getColumn(i + 1).width = look.colWidth(i === 0 ? 22 : 10, h, [...col, sh.total?.[i]]);
  }
  putNotes(ws, notes, cols, look);
  ws.pageSetup.printTitlesRow = head + ':' + head;
  const size = sh.png ? pngSize(sh.png) : null;
  if (sh.png && size) {
    const id = wb.addImage({ base64: sh.png, extension: 'png' });
    const page = pageBelow(ws, cols, head, foot);
    const height = Math.min(Math.round((PIC_W * size.h) / size.w), page.whole);
    const width = Math.round((height * size.w) / size.h);
    ws.addImage(id, { tl: { col: 0, row: foot + 1 }, ext: { width, height } });
    if (height > page.left) ws.getRow(foot + 1).addPageBreak();
    roomForPicture(ws, foot + 2, height);
  }
}

/** The width of a column in pixels: 7 px for each Excel character and 5 px of padding; no width of its own = 64 px. */
const colPx = (ws: ExcelJS.Worksheet, c: number) => (ws.getColumn(c).width ?? 8.43) * 7 + 5;

/**
 * The room for a picture when Excel prints the sheet one page wide, in pixels of the sheet: `left` = below the table on
 * its last page, `whole` = on a page of its own, under the heading row that every page repeats. Why: a picture taller
 * than `left` starts a new page, else Excel cuts it between two pages.
 */
function pageBelow(ws: ExcelJS.Worksheet, cols: number, head: number, foot: number): { left: number; whole: number } {
  const rowPx = (r: number) => ((ws.getRow(r).height ?? 15) * 4) / 3;
  let width = 0;
  for (let c = 1; c <= cols; c++) width += colPx(ws, c);
  const room = PAGE.h / Math.min(1, PAGE.w / Math.max(width, PIC_W));
  let y = 0;
  for (let r = 1; r <= foot + 1; r++) {
    if (y + rowPx(r) > room) y = rowPx(head);
    y += rowPx(r);
  }
  // two rows of play: the file rounds the scale down, and the cells under the picture are whole rows
  return { left: room - y, whole: Math.floor(room - rowPx(head) - 2 * ROW_PX) };
}

/**
 * The cells under a picture, as one merged cell with a space. Why: the app's print window leaves out empty rows and
 * columns at the end and prints a picture only on the page of its first cell, so the picture needs cells that count as
 * used and that are never split between pages.
 */
function roomForPicture(ws: ExcelJS.Worksheet, top: number, height: number) {
  let cols = 0;
  for (let px = 0; px < PIC_W; cols++) px += colPx(ws, cols + 1);
  ws.mergeCells(top, 1, top + Math.ceil(height / ROW_PX) - 1, cols);
  ws.getCell(top, 1).value = ' ';
}

// the lines under the title, each over the width of the table and tall enough for its words
function putNotes(ws: ExcelJS.Worksheet, notes: string[], cols: number, look: ReturnType<typeof lookOf>) {
  let width = 0;
  for (let c = 1; c <= cols; c++) width += ws.getColumn(c).width ?? 10;
  for (const [i, text] of notes.entries()) {
    const r = HEAD_ROW + i;
    ws.mergeCells(r, 1, r, cols);
    const cell = ws.getCell(r, 1);
    cell.value = upperOrd(text);
    cell.font = look.FT.data;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    const height = textHeight(text, look.FT.data, width);
    if (height > textHeight('', look.FT.data, width)) ws.getRow(r).height = height;
  }
}

// «ΤΙ ΣΗΜΑΙΝΕΙ»: A4 standing, every text wrapped
function addMeanings(wb: ExcelJS.Workbook, title: string, rows: string[][], s: AppState) {
  const look = lookOf(s);
  const ws = wb.addWorksheet(MEAN_SHEET, { pageSetup: MEAN_SETUP });
  for (const [i, w] of MEAN_WIDTHS.entries()) ws.getColumn(i + 1).width = w;
  ws.mergeCells(1, 1, 1, MEAN_WIDTHS.length);
  const tc = ws.getCell(1, 1);
  tc.value = upperOrd(title);
  tc.font = look.FT.title;
  tc.alignment = { horizontal: 'center' };
  for (const [r, cells] of [MEANING_HEADS, ...rows].entries()) {
    const row = ws.getRow(HEAD_ROW + r);
    let height = 0;
    for (const [i, v] of cells.entries()) {
      const c = row.getCell(i + 1);
      c.value = v === '' ? null : upperOrd(v);
      c.font = r === 0 ? look.FT.head : look.FT.data;
      c.border = border;
      c.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      if (r === 0) c.fill = GREY.we;
      height = Math.max(height, textHeight(v, c.font, MEAN_WIDTHS[i]));
    }
    row.height = height;
  }
  ws.pageSetup.printTitlesRow = HEAD_ROW + ':' + HEAD_ROW;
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
  const meanings = parts.find((p) => p.meanings?.length)?.meanings;
  if (meanings) addMeanings(wb, title, meanings, s);
  return {
    name: analysisFileName(title, date),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer()), meanings ? [MEAN_SHEET] : []),
    marks: [],
  };
}
