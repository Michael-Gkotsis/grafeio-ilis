// The Excel book «ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ» of the soldiers (main #434, Michael 1/12, 7a).
//
// Purpose: `monthCalBook`: a NEW file, one sheet per platoon (A4 landscape, one page wide) and a legend sheet.
// Does NOT: compute the cells (core/cadre/monthCal.ts `calBook` does, the same as the screen and the «Έλεγχος
//   υπηρεσιών») or write the file.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: ported from main #434. Seat codes are written as they are (Θ1α); all other texts are CAPITALS.
// Covering test: test/month-cal-7a.test.ts.
import type ExcelJS from 'exceljs';
import { MONTHS, type ISODate } from '../shared/dates';
import { upperOrd } from '../shared/text';
import type { AppState } from '../shared/domain';
import { fileNameOf } from '../shared/fileNames';
import { calBook, type CalBook, type CalSheet } from '../core/cadre/monthCal';
import { fitBook, sheetSafe } from './xlsx';
import { border, GREY, lookOf, newBook, type Made } from './excelKit';

type Look = ReturnType<typeof lookOf>;

const FIX = 3; // the fixed columns: Α/Α, ΒΑΘΜΟΣ, ΟΝΟΜΑΤΕΠΩΝΥΜΟ
const SETUP = {
  paperSize: 9,
  orientation: 'landscape' as const,
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
  margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
};

// The heading row (the day number over the day name) and one row per soldier; the days of weekends and holidays grey.
function grid(ws: ExcelJS.Worksheet, sh: CalSheet, { al, FT }: Look): void {
  const nd = sh.days.length;
  const shade = (i: number) => (i >= FIX && i < FIX + nd ? sh.shade[i - FIX] : '');
  const head = ws.getRow(3);
  const heads = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', ...sh.days.map((x) => x.n + '\n' + x.dow), 'ΥΠ.'];
  for (const [i, h] of heads.entries()) {
    const c = head.getCell(i + 1);
    c.value = h;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
    const sd = shade(i);
    if (sd) c.fill = GREY[sd];
  }
  for (const [j, r] of sh.rows.entries()) {
    const row = ws.getRow(4 + j);
    for (const [i, v] of [j + 1, r.rank, r.name, ...r.cells, r.total].entries()) {
      const c = row.getCell(i + 1);
      c.value = v;
      c.border = border;
      c.font = FT.data;
      c.alignment = i === 2 ? { ...al, horizontal: 'left' as const } : al;
      const sd = shade(i);
      if (sd) c.fill = GREY[sd];
      if (v && i >= FIX && i < FIX + nd) c.font = { ...FT.data, bold: true };
    }
  }
}

// «ΚΑΝΕΝΑΣ» on an empty sheet, then the legend line under the grid; returns the last row (the signatures go below).
function foot(ws: ExcelJS.Worksheet, sh: CalSheet, bk: CalBook, { F, Z }: Look, W: number): number {
  if (!sh.rows.length) {
    ws.mergeCells(4, 1, 4, W);
    const c = ws.getCell(4, 1);
    c.value = 'ΚΑΝΕΝΑΣ';
    c.alignment = { horizontal: 'center' };
    c.font = { name: F, italic: true, size: Z };
  }
  const at = 4 + Math.max(1, sh.rows.length) + 1;
  ws.mergeCells(at, 1, at, W);
  const lg = ws.getCell(at, 1);
  lg.value =
    'ΥΠΟΜΝΗΜΑ: ΚΩΔΙΚΟΣ ΘΕΣΗΣ = ΥΠΗΡΕΣΙΑ' +
    bk.legend.map((l) => ' · ' + l.code + ' = ' + l.name).join('') +
    ' · ΥΠ. = ΥΠΗΡΕΣΙΕΣ ΤΟΥ ΜΗΝΑ';
  lg.font = { name: F, size: Math.max(7, Z - 2), italic: true };
  lg.alignment = { horizontal: 'left', wrapText: true };
  ws.getRow(at).height = Math.max(16, Math.ceil(String(lg.value).length / (W * 3)) * 14);
  return at;
}

function columns(ws: ExcelJS.Worksheet, sh: CalSheet, { colWidth }: Look, W: number): void {
  ws.getColumn(1).width = colWidth(4, 'Α/Α', [sh.rows.length]);
  ws.getColumn(2).width = Math.min(
    14,
    colWidth(
      8,
      'ΒΑΘΜΟΣ',
      sh.rows.map((r) => r.rank),
    ),
  );
  ws.getColumn(3).width = Math.min(
    30,
    colWidth(
      18,
      'ΟΝΟΜΑΤΕΠΩΝΥΜΟ',
      sh.rows.map((r) => r.name),
    ),
  );
  for (let j = 0; j < sh.days.length; j++)
    ws.getColumn(FIX + 1 + j).width = Math.min(
      8,
      colWidth(
        3.2,
        String(sh.days[j].n),
        sh.rows.map((r) => r.cells[j]),
        true,
      ),
    );
  ws.getColumn(W).width = 6;
}

// The legend sheet: each code and what it means.
function legendSheet(wb: ExcelJS.Workbook, bk: CalBook, { FT }: Look): void {
  const lw = wb.addWorksheet('ΥΠΟΜΝΗΜΑ');
  lw.getColumn(1).width = 12;
  lw.getColumn(2).width = 48;
  const rows: [string, string][] = [
    ['ΘΕΣΗ', 'ΚΩΔΙΚΟΣ ΘΕΣΗΣ ΥΠΗΡΕΣΙΑΣ'],
    ...bk.legend.map((l) => [l.code, l.name] as [string, string]),
    ['ΥΠ.', 'ΥΠΗΡΕΣΙΕΣ ΤΟΥ ΜΗΝΑ (ΜΕΤΡΑ ΓΙΑ 1 ΚΑΙ ΜΕ ΤΟ ΧΕΡΙ ΟΠΩΣ ΣΤΟΝ ΕΛΕΓΧΟ ΥΠΗΡΕΣΙΩΝ)'],
    ['ΑΝΟΙΧΤΟ ΓΚΡΙ', 'ΣΑΒΒΑΤΟ ΚΑΙ ΚΥΡΙΑΚΗ'],
    ['ΣΚΟΥΡΟ ΓΚΡΙ', 'ΑΡΓΙΑ'],
    ['*', 'ΕΞΑΙΡΕΣΗ ΑΠΟ ΥΠΗΡΕΣΙΕΣ ΤΗ ΜΕΡΑ ΑΥΤΗ'],
  ];
  for (const [i, [a, b]] of rows.entries()) {
    const r = lw.getRow(i + 1);
    const c1 = r.getCell(1),
      c2 = r.getCell(2);
    c1.value = a;
    c2.value = b;
    c1.font = { ...FT.head };
    c2.font = FT.data;
    c1.border = border;
    c2.border = border;
  }
  lw.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
}

/**
 * The book «ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ» of the month `ym` ('YYYY-MM'), made on `d`: one sheet per platoon and the legend.
 * @see test/month-cal-7a.test.ts
 */
export async function monthCalBook(s: AppState, ym: string, d: ISODate): Promise<Made> {
  const wb = newBook(d);
  const bk = calBook(s, ym);
  const look = lookOf(s);
  const marks: Made['marks'] = [];
  for (const sh of bk.sheets) {
    const ws = wb.addWorksheet(sheetSafe(sh.name), {
      pageSetup: SETUP,
      views: [{ state: 'frozen', xSplit: FIX, ySplit: 3 }],
    });
    const W = FIX + sh.days.length + 1;
    ws.mergeCells(1, 1, 1, W);
    const t = ws.getCell(1, 1);
    t.value = sh.title;
    t.font = look.FT.title;
    t.alignment = { horizontal: 'center' };
    grid(ws, sh, look);
    const at = foot(ws, sh, bk, look, W);
    columns(ws, sh, look, W);
    ws.pageSetup.printTitlesRow = '3:3';
    marks.push({ sheet: ws.name, key: 'main', head: [], date: [], title: ['A1'], foot: at, cols: W });
  }
  legendSheet(wb, bk, look);
  return {
    name: fileNameOf(s.settings, 'monthCal', { text: upperOrd(MONTHS[+ym.slice(5, 7) - 1]) + ' ' + ym.slice(0, 4) }),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks,
  };
}
