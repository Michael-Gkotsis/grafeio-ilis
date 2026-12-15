// The monthly Excel «ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ» (sample 03): people × days with the post code, grey weekends and holidays.
//
// Purpose: `dutyCheck` (a new book from scratch, one sheet).
// Does NOT: decide what a cell holds (core/duty/dutyCheckCells.ts, core/cadre/checkRoster.ts `checkRow` and
//   core/duty/dayCell.ts, the same rules as the screen grid), which duty columns show (core/duty/checkCols.ts) or read
//   the book back (core/excel-in/dutyCheck*).
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: moved out of excel.ts (which may only shrink) when the check got the cadre schedule codes and «Μετρά για 1»
//   (main #414, @decision Michael 26/11). The cells are written as before, byte for byte. The duty columns follow
//   settings.checkCols (main #426, @decision Michael 1/12); with nothing chosen the file is the same as before.
//   The soldiers are those in the strength on a day of the month, and the code of a move reason is grey italics
//   (main #428, @decision Michael 1/12).
// Covering tests: test/elegxos-plegma-kodikoi.test.ts, test/duty-once-2611.test.ts, test/unit-duties.test.ts, test/golden-outputs.test.ts,
//   test/kinisi-logoi-kodikoi.test.ts.
import ExcelJS from 'exceljs';
import { MONTHS, parseD, type ISODate } from '../shared/dates';
import { norm, collator, upperOrd } from '../shared/text';
import { fatherTxt, roomCell, type AppState, type Person, type Status } from '../shared/domain';
import { live, rankTxt } from '../shared/ranks';
import { isHol } from '../shared/rules';
import { fitBook } from './xlsx';
import { fileNameOf } from '../shared/fileNames';
import { dutyCheckCells } from '../core/duty/dutyCheckCells';
import { checkCadres, checkRow, rosterCodes, type CheckRow } from '../core/cadre/checkRoster';
import { checkDutyCols, type CheckCols } from '../core/duty/checkCols';
import { dayCell, monthPeople } from '../core/duty/dayCell';
import { linkedSvc } from '../core/cadre/seatLink';
import { goneWithDuty } from '../core/people/personDelete';
import { lookOf, type Made } from './excelKit';

const FIX = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ'];
const thin = { style: 'thin' as const };
const border = { top: thin, left: thin, bottom: thin, right: thin };
const gray = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFD9D9D9' } };
type Look = ReturnType<typeof lookOf>;
type Line = { p: Person; row: CheckRow };

// The rows: the soldiers in the strength on a day of the month (main #428) by room and name, then the cadre members with a duty this month (@decision Michael 26/10),
// with rank; a cadre member with only schedule duties has a row too (@decision Michael 26/11).
function checkLines(s: AppState, days: ISODate[], hol: boolean[]): { lines: Line[]; cols: CheckCols } {
  const { per } = dutyCheckCells(s, days, (k) => linkedSvc(s.settings, k)?.short);
  const roster = rosterCodes(s, days[0].slice(0, 7));
  const people = [
    ...monthPeople(s, days).sort((a, b) => (a.room ?? 99) - (b.room ?? 99) || collator.compare(a.last, b.last)),
    ...checkCadres(s, roster, (pid) => per.has(pid)),
    ...goneWithDuty(s, (pid) => per.has(pid)), // deleted: by name (main #429)
  ];
  const lines = people.map((p) => ({ p, row: checkRow(s, p, days, hol, per.get(p.id), roster) }));
  // the duty columns at the end: Θ, Μ, ΛΥ and the own duties, by settings.checkCols (@decision Michael 1/12)
  return {
    lines,
    cols: checkDutyCols(
      s.settings,
      'excel',
      lines.map((l) => l.row),
    ),
  };
}

type Vals = { vals: (string | number)[]; mv: Set<number>; ab: Set<number> };
// The values of one row: number, name, a code or an absence reason per day, then the totals; `mv`: the columns that
// hold the code of a move reason or «-» out of the strength.
function rowValues(s: AppState, ls: Status[], { p, row }: Line, i: number, days: ISODate[], cols: CheckCols): Vals {
  const vals: (string | number)[] = [i + 1, upperOrd(rankTxt(p)), upperOrd(p.last), upperOrd(p.first + fatherTxt(p))];
  const mv = new Set<number>();
  const ab = new Set<number>(); // hospital / honorary codes (no dot): drawn as an absence too
  // a duty, else «-» / the move reason out of the strength, else the reason of the absence (Κ.Α, ΑΝ.ΑΔ, Ε.Υ…,
  // ΠΡΟΑΝ.): the same rule as the screen grid
  for (const [j, d] of days.entries()) {
    const dc = dayCell(s, ls, p.id, d, row.codes[j], p);
    if (dc.move) mv.add(vals.length);
    if (dc.plain) ab.add(vals.length);
    vals.push(dc.text);
  }
  const c = row.byKind;
  vals.push(
    roomCell(s.settings, p.room),
    row.total,
    row.hol,
    ...cols.base.map(([, k]) => c[k] || ''),
    ...cols.own.map((n) => row.own[n] || ''),
  );
  return { vals, mv, ab };
}

function writeRow(ws: ExcelJS.Worksheet, r: number, { vals, mv, ab }: Vals, hol: boolean[], look: Look) {
  const { F, Z, al, FT } = look;
  const row = ws.getRow(r);
  const nd = hol.length;
  for (const [j, v] of vals.entries()) {
    const cell = row.getCell(j + 1);
    cell.value = v;
    cell.border = border;
    cell.font = FT.data;
    cell.alignment = al;
    if (j >= FIX.length && j < FIX.length + nd) {
      if (hol[j - FIX.length]) cell.fill = gray;
      // grey italics: an absence reason with a dot (Κ.Α…) and the code of a move reason (Michael 1/12), not a duty code
      if (typeof v === 'string' && (v.includes('.') || mv.has(j) || ab.has(j)))
        cell.font = { name: F, size: Math.max(6, Z - 2), italic: true, color: { argb: 'FF666666' } };
      else if (v) cell.font = { ...FT.data, bold: true };
    }
  }
}

function writeHead(ws: ExcelJS.Worksheet, title: string, days: ISODate[], hol: boolean[], tail: string[], look: Look) {
  const { al, FT } = look;
  const W = FIX.length + days.length + tail.length;
  ws.mergeCells(1, 1, 1, W);
  ws.getCell(1, 1).value = title;
  ws.getCell(1, 1).font = FT.title;
  ws.getCell(1, 1).alignment = { horizontal: 'center' };
  const head = ws.getRow(3);
  for (const [i, t] of [...FIX, ...days.map((d) => String(parseD(d).getDate())), ...tail].entries()) {
    const c = head.getCell(i + 1);
    c.value = t;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
    if (i >= FIX.length && i < FIX.length + days.length && hol[i - FIX.length]) c.fill = gray;
  }
}

function setWidths(ws: ExcelJS.Worksheet, lines: Line[], nd: number, tail: string[], nBase: number, look: Look) {
  const { fitWidth, colWidth } = look;
  ws.getColumn(1).width = fitWidth(4, [lines.length]);
  for (const [j, w] of [7, 18, 13].entries())
    ws.getColumn(j + 2).width = Math.min(
      30,
      colWidth(
        w,
        FIX[j + 1],
        lines.map(({ p }) => [rankTxt(p), p.last, p.first + fatherTxt(p)][j]),
      ),
    );
  // days: as wide as the longest code of the column (bold), up to 8
  for (let j = 0; j < nd; j++)
    ws.getColumn(FIX.length + 1 + j).width = fitWidth(
      3.2,
      lines.map(({ row }) => row.codes[j]),
      8,
      true,
    );
  for (let j = 0; j < tail.length; j++)
    ws.getColumn(FIX.length + nd + 1 + j).width =
      j < 3 + nBase ? fitWidth(4.5, [tail[j]], 8, true) : fitWidth(4.5, [tail[j]], 14, true);
}

/** The monthly «Έλεγχος υπηρεσιών» of month `ym` ('YYYY-MM'). */
export async function dutyCheck(s: AppState, ym: string): Promise<Made> {
  const [y, m] = ym.split('-').map(Number);
  const nd = new Date(y, m, 0).getDate();
  const days: ISODate[] = Array.from({ length: nd }, (_, i) => ym + '-' + String(i + 1).padStart(2, '0'));
  const hol = days.map((d) => isHol(s.settings, d));
  const { lines, cols } = checkLines(s, days, hol);
  const look = lookOf(s);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Γραφείο Λοχία';
  // A fixed date in the file properties: the same data gives the same file, so the auto-update does not write it again
  // on every change of the app (else only docProps/core.xml changed)
  wb.created = wb.modified = new Date(Date.UTC(y, m - 1, 1));
  const ws = wb.addWorksheet('ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ', {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
    views: [{ state: 'frozen', xSplit: 4, ySplit: 3 }],
  });
  const tail = ['ΘΑΛ.', 'ΣΥΝ.', 'ΑΡΓ.', ...cols.base.map(([l]) => l), ...cols.own];
  const W = FIX.length + nd + tail.length;
  writeHead(ws, 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + norm(MONTHS[m - 1]) + ' ' + y, days, hol, tail, look);
  const ls = live(s);
  for (const [i, line] of lines.entries()) writeRow(ws, 4 + i, rowValues(s, ls, line, i, days, cols), hol, look);
  setWidths(ws, lines, nd, tail, cols.base.length, look);
  const foot = 5 + lines.length;
  ws.getCell(foot, 1).value =
    'Θ1α… θαλαμοφύλακας (θέση) · Μ1… μαγειρεία · ΛΥ / ΔΥ · σκέτο γράμμα: χωρίς θέση · γκρι: ΣΚ και αργίες · πλάγια: λόγος απουσίας (Κ.Α άδεια, ΑΝ.ΑΔ αναρρωτική, Ε.Υ, Ε.Α)';
  ws.getCell(foot, 1).font = { name: look.F, size: Math.max(7, look.Z - 2), italic: true };
  ws.pageSetup.printTitlesRow = '3:3';
  const data = await fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
  return {
    name: fileNameOf(s.settings, 'check', { text: norm(MONTHS[m - 1]) + ' ' + y }),
    data,
    marks: [{ sheet: ws.name, key: 'main', head: [], date: [], title: ['A1'], foot, cols: W }],
  };
}
