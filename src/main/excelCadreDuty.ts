// The Excel book «ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ» of the cadre duties.
//
// Purpose: `cadreDutyBook`: a NEW file with two sheets for one month: «ΑΝΑ ΑΤΟΜΟ» (grid with the codes, Σ and the limit)
//   and «ΑΝΑ ΗΜΕΡΑ» (who does each service each day). A4 landscape, one page wide, grey weekends and holidays.
// Does NOT: compute the numbers (core/cadre/dutySheet.ts does, the same as the screen) or write the file.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: ported from main (#344, 17/11). A new file, apart from ΣΤΕΛΕΧΗ.xlsx.
// Covering test: test/cadre-duty-roster.test.ts.
import type ExcelJS from 'exceljs';
import { MONTHS, type ISODate } from '../shared/dates';
import { dutySheet } from '../shared/cadreDuty';
import { upperOrd } from '../shared/text';
import type { AppState } from '../shared/domain';
import { fileNameOf } from '../shared/fileNames';
import { fitBook } from './xlsx';
import { border, GREY, lookOf, newBook, type Made } from './excelKit';

type DutyData = ReturnType<typeof dutySheet>;
type Look = ReturnType<typeof lookOf>;

const FIX = 4; // the fixed columns: Α/Α, ΒΑΘΜΟΣ, ΟΝΟΜΑΤΕΠΩΝΥΜΟ, ΟΜΑΔΑ
const SETUP = {
  paperSize: 9,
  orientation: 'landscape' as const,
  fitToPage: true,
  fitToWidth: 1,
  fitToHeight: 0,
  margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
};
const GREY_NOTE = 'ΑΝΟΙΧΤΟ ΓΚΡΙ: ΣΑΒΒΑΤΟ ΚΑΙ ΚΥΡΙΑΚΗ · ΣΚΟΥΡΟ ΓΚΡΙ: ΑΡΓΙΑ';

function titleRow(ws: ExcelJS.Worksheet, sh: DutyData, s: AppState, { FT }: Look, cols: number): void {
  ws.mergeCells(1, 1, 1, cols);
  const t = ws.getCell(1, 1);
  t.value = upperOrd(sh.title + ' · ' + s.settings.unitName);
  t.font = FT.title;
  t.alignment = { horizontal: 'center' };
}
// The heading and one row per member, then the legend and the note on the grey.
function personGrid(ws: ExcelJS.Worksheet, sh: DutyData, { F, Z, al, FT }: Look, W: number): number {
  const nd = sh.days.length;
  const heads = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΟΜΑΔΑ', ...sh.days.map((x) => x.n + '\n' + x.dow), 'Σ', 'ΟΡΙΟ'];
  for (const [i, h] of heads.entries()) {
    const c = ws.getRow(3).getCell(i + 1);
    c.value = upperOrd(h);
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
    const g = i >= FIX && i < FIX + nd ? sh.shade[i - FIX] : '';
    if (g) c.fill = GREY[g];
  }
  for (const [j, r] of sh.byPerson.entries()) {
    const row = ws.getRow(4 + j);
    for (const [i, v] of [j + 1, r.rank, r.name, r.group, ...r.cells, r.sum, r.limit].entries()) {
      const c = row.getCell(i + 1);
      c.value = v;
      c.border = border;
      c.font = FT.data;
      c.alignment = i === 2 || i === 3 ? { ...al, horizontal: 'left' as const } : al;
      if (i >= FIX && i < FIX + nd) {
        const g = sh.shade[i - FIX];
        if (g) c.fill = GREY[g];
        if (v) c.font = { ...FT.data, bold: true };
      }
    }
  }
  if (!sh.byPerson.length) {
    ws.mergeCells(4, 1, 4, W);
    const c = ws.getCell(4, 1);
    c.value = 'ΚΑΝΕΝΑΣ';
    c.alignment = { horizontal: 'center' };
    c.font = { name: F, italic: true, size: Z };
  }
  const foot = 4 + Math.max(1, sh.byPerson.length) + 1;
  const small = { name: F, size: Math.max(7, Z - 2), italic: true };
  ws.mergeCells(foot, 1, foot, W);
  ws.getCell(foot, 1).value = sh.legend;
  ws.getCell(foot, 1).font = small;
  ws.getCell(foot, 1).alignment = { horizontal: 'left', wrapText: true };
  ws.getRow(foot).height = Math.max(16, Math.ceil(sh.legend.length / (W * 3)) * 14);
  ws.mergeCells(foot + 1, 1, foot + 1, W);
  ws.getCell(foot + 1, 1).value = GREY_NOTE;
  ws.getCell(foot + 1, 1).font = small;
  return foot;
}
function personColumns(ws: ExcelJS.Worksheet, sh: DutyData, { colWidth }: Look, W: number): void {
  const rows = sh.byPerson;
  const nd = sh.days.length;
  ws.getColumn(1).width = colWidth(4, 'Α/Α', [rows.length]);
  ws.getColumn(2).width = Math.min(
    14,
    colWidth(
      8,
      'ΒΑΘΜΟΣ',
      rows.map((r) => r.rank),
    ),
  );
  ws.getColumn(3).width = Math.min(
    30,
    colWidth(
      18,
      'ΟΝΟΜΑΤΕΠΩΝΥΜΟ',
      rows.map((r) => r.name),
    ),
  );
  ws.getColumn(4).width = Math.min(
    18,
    colWidth(
      8,
      'ΟΜΑΔΑ',
      rows.map((r) => r.group),
    ),
  );
  for (let j = 0; j < nd; j++)
    ws.getColumn(FIX + 1 + j).width = Math.min(
      8,
      colWidth(
        3.2,
        String(sh.days[j].n),
        rows.map((r) => r.cells[j]),
        true,
      ),
    );
  ws.getColumn(FIX + nd + 1).width = colWidth(
    4,
    'Σ',
    rows.map((r) => r.sum),
  );
  ws.getColumn(W).width = Math.min(
    18,
    colWidth(
      7,
      'ΟΡΙΟ',
      rows.map((r) => r.limit),
    ),
  );
}
// The second sheet: date, weekday, service, who. Returns the row of the note.
function dayGrid(ws: ExcelJS.Worksheet, sh: DutyData, { F, Z, al, FT, colWidth }: Look): number {
  for (const [i, h] of ['ΗΜΕΡΟΜΗΝΙΑ', 'ΗΜΕΡΑ', 'ΥΠΗΡΕΣΙΑ', 'ΒΑΘΜΟΣ ΚΑΙ ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].entries()) {
    const c = ws.getRow(3).getCell(i + 1);
    c.value = h;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
  }
  for (const [j, r] of sh.byDay.entries())
    for (const [i, v] of [r.date, r.dow, r.svc, r.who].entries()) {
      const c = ws.getRow(4 + j).getCell(i + 1);
      c.value = v;
      c.border = border;
      c.font = FT.data;
      c.alignment = i === 3 ? { ...al, horizontal: 'left' as const, wrapText: true } : al;
      if (r.shade) c.fill = GREY[r.shade];
    }
  if (!sh.byDay.length) {
    ws.mergeCells(4, 1, 4, 4);
    const c = ws.getCell(4, 1);
    c.value = 'ΔΕΝ ΕΧΟΥΝ ΟΡΙΣΤΕΙ ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ';
    c.alignment = { horizontal: 'center' };
    c.font = { name: F, italic: true, size: Z };
  }
  const foot = 4 + Math.max(1, sh.byDay.length) + 1;
  ws.mergeCells(foot, 1, foot, 4);
  ws.getCell(foot, 1).value = GREY_NOTE;
  ws.getCell(foot, 1).font = { name: F, size: Math.max(7, Z - 2), italic: true };
  ws.getColumn(1).width = colWidth(
    12,
    'ΗΜΕΡΟΜΗΝΙΑ',
    sh.byDay.map((r) => r.date),
  );
  ws.getColumn(2).width = colWidth(
    6,
    'ΗΜΕΡΑ',
    sh.byDay.map((r) => r.dow),
  );
  ws.getColumn(3).width = Math.min(
    30,
    colWidth(
      14,
      'ΥΠΗΡΕΣΙΑ',
      sh.byDay.map((r) => r.svc),
    ),
  );
  ws.getColumn(4).width = Math.min(
    60,
    colWidth(
      24,
      'ΒΑΘΜΟΣ ΚΑΙ ΟΝΟΜΑΤΕΠΩΝΥΜΟ',
      sh.byDay.map((r) => r.who),
    ),
  );
  return foot;
}

/** The book of the cadre duties of the month `ym` (YYYY-MM): two sheets, per person and per day. */
export async function cadreDutyBook(s: AppState, ym: string, d: ISODate): Promise<Made> {
  const wb = newBook(d);
  const sh = dutySheet(s, ym);
  const look = lookOf(s);
  const nd = sh.days.length;
  const W = FIX + nd + 2;
  const ws = wb.addWorksheet('ΑΝΑ ΑΤΟΜΟ', { pageSetup: SETUP, views: [{ state: 'frozen', xSplit: 4, ySplit: 3 }] });
  titleRow(ws, sh, s, look, W);
  const foot = personGrid(ws, sh, look, W);
  personColumns(ws, sh, look, W);
  ws.pageSetup.printTitlesRow = '3:3';
  const w2 = wb.addWorksheet('ΑΝΑ ΗΜΕΡΑ', { pageSetup: SETUP, views: [{ state: 'frozen', ySplit: 3 }] });
  titleRow(w2, sh, s, look, 4);
  const f2 = dayGrid(w2, sh, look);
  w2.pageSetup.printTitlesRow = '3:3';
  return {
    name: fileNameOf(s.settings, 'cadreDuty', { text: upperOrd(MONTHS[+ym.slice(5, 7) - 1]) + ' ' + ym.slice(0, 4) }),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks: [
      { sheet: ws.name, key: 'main', head: [], date: [], title: ['A1'], foot: foot + 1, cols: W },
      { sheet: w2.name, key: 'main', head: [], date: [], title: ['A1'], foot: f2, cols: 4 },
    ],
  };
}
