// Ημερολόγιο κωλυομένων-απόντων as an Excel file (moved from excel.ts; P-150 adds the father's name and the room columns).
// Purpose: `imerBook`, the sheet per platoon with one row per soldier and one column per day.
// Does NOT: read the file back or compute the cells (src/core/statuses/imer.ts does).
// Owner layer: main (ExcelJS, loaded lazily through excel.ts). Why: excel.ts was over its size ratchet.
// @decision Michael 10/12 (P-150): ΠΑΤΡΩΝΥΜΟ and ΘΑΛ. are own columns, so ΟΝΟΜΑ never adds «του …»; this paper only.
// Covering tests: test/imer.test.ts, test/prp150-imer-month.test.ts.
import { MONTHS, today, type ISODate } from '../shared/dates';
import { upperOrd } from '../shared/text';
import { roomPaperWord, type AppState, type DutyKind, type Person, type Settings } from '../shared/domain';
import { rankTxt } from '../shared/ranks';
import { colName, fitBook, sheetSafe } from './xlsx';
import { fileNameOf } from '../shared/fileNames';
import {
  DUTY_CODES,
  IMER_ROWS,
  imerCode,
  imerRowOn,
  imerDays,
  imerGrid,
  imerSheets,
  imerTitle,
  sumTotals,
  type ImerPart,
  type ImerReq,
} from '../shared/imer';
import { currentEsso, essoName } from '../shared/esso';
import { lookOf, newBook, type Made, type MadeSheet } from './excelKit';

/** Number of the fixed columns before the days: Α/Α, ΒΑΘΜΟΣ, Ο-Σ, ΕΠΙΘΕΤΟ, ΟΝΟΜΑ, ΠΑΤΡΩΝΥΜΟ, ΘΑΛ. */
const FIXED = 7;

type Look = ReturnType<typeof lookOf>;
type Sheet = ImerPart;
type Sheets = ReturnType<typeof newBook>;
type Ws = ReturnType<Sheets['addWorksheet']>;

const thin = { style: 'thin' as const };
const border = { top: thin, left: thin, bottom: thin, right: thin };
const gray = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFD9D9D9' } };
const light = { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb: 'FFF2F2F2' } };

/** The room as the app writes it («Θ4», the own name in capitals, empty with 0 rooms); empty for a person with no room. */
const roomCell = (p: Person, st: Settings): string => roomPaperWord(st, p.room);

/** The legend: the codes of the table «Κωδικοί…», then the duty codes. */
function legendOf(s: AppState): [string, string][] {
  return [
    ...IMER_ROWS.filter((r) => imerRowOn(s.settings, r)).map(
      (r) => [imerCode(s.settings, r.key), r.label] as [string, string],
    ),
    ...[
      ['th', 'Θαλαμοφύλακας'],
      ['op', 'Οπλοφύλακας'],
      ['sk', 'Σκοπός'],
      ['mg', 'Μαγειρεία'],
      ['ly', 'Λ/Υ - Δ/Υ'],
      ['tae', 'ΤΑΕ'],
      ['other', 'Περιπολία / άλλη υπηρεσία'],
    ].map(([k, n]) => [DUTY_CODES[k as DutyKind], n] as [string, string]),
    ['ΓΡ', 'Γραφέας'],
    ['ΕΣΤ', 'Εστιάτορας'],
  ];
}

/** The sheets to write: per platoon, one for all, or both, by the setting; one empty sheet when nobody is in. */
function sheetsOf(s: AppState, o: ImerReq, days: ISODate[]): Sheet[] {
  const td = today();
  const parts = imerGrid(s, o.from, o.to, !!o.all, td).groups;
  const mode = imerSheets(s.settings);
  const flat: ImerPart = {
    g: { name: 'ΣΥΝΟΛΙΚΟ ΙΛΗΣ', unit: 'ΣΥΝΟΛΙΚΟ ΙΛΗΣ', rooms: '', rows: parts.flatMap((x) => x.g.rows) },
    cells: parts.flatMap((x) => x.cells),
    tot: sumTotals(parts.map((x) => x.tot)),
  };
  const sheets = (mode === 'unit' ? parts : mode === 'all' ? [flat] : [...parts, flat]).filter((x) => x.g.rows.length);
  if (!sheets.length)
    sheets.push({
      g: { name: 'ΣΥΝΟΛΙΚΟ ΙΛΗΣ', unit: 'ΣΥΝΟΛΙΚΟ ΙΛΗΣ', rooms: '', rows: [] },
      cells: [],
      tot: days.map((d) => ({ p: 0, a: 0, show: d <= td })),
    });
  return sheets;
}

/** Unit head at the right, the title row and the months above the days. Returns the first column of the unit head. */
function headBlock(
  ws: Ws,
  s: AppState,
  x: Sheet,
  days: ISODate[],
  title: string,
  look: Look,
): { unitHead: string[]; c0: number } {
  const { FT } = look;
  const W = FIXED + Math.max(days.length, 1);
  const nm = upperOrd(x.g.name);
  const bw = Math.min(5, W - FIXED);
  const c0 = W - bw + 1;
  const unitHead = [...s.settings.unit.map((u) => upperOrd(u)), x.g.name === 'ΣΥΝΟΛΙΚΟ ΙΛΗΣ' ? '' : nm, x.g.rooms];
  for (const [i, t] of unitHead.entries()) {
    ws.mergeCells(i + 1, c0, i + 1, W);
    const c = ws.getCell(i + 1, c0);
    c.value = t || null;
    c.font = FT.unit;
    c.alignment = { horizontal: 'center' };
  }
  ws.mergeCells(7, 1, 7, W);
  const tc = ws.getCell(7, 1);
  tc.value = title;
  tc.font = FT.title;
  tc.alignment = { horizontal: 'center' };
  ws.mergeCells(8, 1, 8, FIXED);
  const uc = ws.getCell(8, 1);
  uc.value = nm;
  uc.font = FT.head;
  // the months above their days
  for (let i = 0; i < days.length; ) {
    let j = i;
    while (j + 1 < days.length && days[j + 1].slice(0, 7) === days[i].slice(0, 7)) j++;
    ws.mergeCells(8, FIXED + 1 + i, 8, FIXED + 1 + j);
    const mc = ws.getCell(8, FIXED + 1 + i);
    mc.value = upperOrd(MONTHS[+days[i].slice(5, 7) - 1]);
    mc.font = FT.head;
    mc.alignment = { horizontal: 'center' };
    mc.border = border;
    i = j + 1;
  }
  return { unitHead, c0 };
}

/** The heading row, one row per soldier and the Π / Α totals under the days. */
function bodyRows(ws: Ws, x: Sheet, days: ISODate[], head: number, look: Look, st: Settings): void {
  const { al, FT } = look;
  const heads = ['Α/Α', 'ΒΑΘΜΟΣ', 'Ο-Σ', 'ΕΠΙΘΕΤΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΘΑΛ.', ...days.map((d) => +d.slice(8, 10))];
  for (const [i, h] of heads.entries()) {
    const c = ws.getRow(head).getCell(i + 1);
    c.value = h;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
    c.fill = gray;
  }
  for (const [i, p] of x.g.rows.entries()) {
    const row = ws.getRow(head + 1 + i);
    const fixed = [i + 1, rankTxt(p), p.spec, p.last, p.first, p.father || '', roomCell(p, st)];
    for (const [k, v] of fixed.entries()) {
      const c = row.getCell(k + 1);
      c.value = typeof v === 'string' ? upperOrd(v) : v;
      c.font = FT.data;
      c.alignment = al;
      c.border = border;
    }
    for (const [k, cl] of x.cells[i].entries()) {
      const c = row.getCell(FIXED + 1 + k);
      c.value = cl.code ? upperOrd(cl.code) : null;
      c.font = cl.code ? { ...FT.data, bold: true } : FT.data;
      c.alignment = al;
      c.border = border;
      if (cl.count === 'A' && cl.code) c.fill = light;
    }
  }
  for (const [k, t] of ['Π', 'Α'].entries()) {
    const row = ws.getRow(head + 1 + x.g.rows.length + k);
    if (k === 0) {
      const c = row.getCell(1);
      c.value = 'ΣΥΝΟΛΟ';
      c.font = FT.head;
    }
    const l = row.getCell(3);
    l.value = t;
    l.font = FT.head;
    l.alignment = al;
    for (const [i, tt] of x.tot.entries()) {
      const c = row.getCell(FIXED + 1 + i);
      c.value = tt.show ? (k === 0 ? tt.p : tt.a) : null;
      c.font = FT.head;
      c.alignment = al;
      c.border = border;
    }
    for (let i = 1; i <= FIXED; i++) row.getCell(i).border = border;
  }
}

/** The legend under the totals (names in ΕΠΙΘΕΤΟ, codes in ΟΝΟΜΑ). Returns the row after the last line. */
function legendRows(ws: Ws, legend: [string, string][], from: number, look: Look): number {
  const { F, Z } = look;
  let r = from;
  for (const [code, what] of legend) {
    const a = ws.getRow(r++);
    const d = a.getCell(4);
    d.value = upperOrd(what);
    d.font = { name: F, size: Math.max(7, Z - 1) };
    const e = a.getCell(5);
    e.value = upperOrd(code);
    e.font = { name: F, size: Math.max(7, Z - 1), bold: true };
  }
  return r;
}

/** Column widths and the frozen pane. */
function widths(ws: Ws, x: Sheet, legend: [string, string][], look: Look, st: Settings): void {
  const { fitWidth } = look;
  const rows = x.g.rows;
  ws.getColumn(1).width = fitWidth(4, [rows.length]);
  ws.getColumn(2).width = fitWidth(
    7,
    rows.map((p) => rankTxt(p)),
    14,
  );
  ws.getColumn(3).width = fitWidth(
    5,
    rows.map((p) => p.spec),
    8,
  );
  ws.getColumn(4).width = fitWidth(14, [...rows.map((p) => p.last), ...legend.map((l) => l[1])], 30);
  ws.getColumn(5).width = fitWidth(
    12,
    rows.map((p) => p.first),
    24,
  );
  ws.getColumn(6).width = fitWidth(
    12,
    rows.map((p) => p.father || ''),
    24,
  );
  ws.getColumn(7).width = fitWidth(
    5,
    rows.map((p) => roomCell(p, st)),
    8,
  );
  for (let i = 0; i < x.tot.length; i++) {
    ws.getColumn(FIXED + 1 + i).width = fitWidth(
      4.2,
      x.cells.map((r) => r[i]?.code),
      9,
      true,
    );
  }
}

// Ημερολόγιο κωλυομένων-απόντων (Michael, 3/11): όπως το Excel του (ΗΜΕΡΟΛΟΓΙΟ ΚΩΛΥΟΜΕΝΩΝ-ΑΠΟΝΤΩΝ / ΔΥΝΑΜΟΛΟΓΙΟ ΕΚΠΑΙΔΕΥΣΗΣ):
// ένα φύλλο ανά ουλαμό (ή ένα για όλη την Ίλη), γραμμή ανά στρατιώτη, στήλη ανά μέρα εκπαίδευσης, σύνολα Π/Α και υπόμνημα κωδικών.
// Γράφει ό,τι δείχνει η οθόνη, και τα κελιά που γράφτηκαν με το χέρι. Νέο αρχείο κάθε φορά: δεν διαβάζεται πίσω.
// P-150 (Michael 10/12): στήλες ΠΑΤΡΩΝΥΜΟ και ΘΑΛ. σε κάθε γραμμή· η περίοδος μπορεί να είναι ολόκληρος ο μήνας.
/** Builds the whole book for the days of `o` (`o.all` = every day, not only training days). */
export async function imerBook(s: AppState, o: ImerReq): Promise<Made> {
  const look = lookOf(s);
  const days = imerDays(s, o.from, o.to, !!o.all);
  const sheets = sheetsOf(s, o, days);
  const wb = newBook(o.from);
  const marks: MadeSheet[] = [];
  const esso = currentEsso(s);
  const title = upperOrd(imerTitle(s.settings) + (esso ? ' ' + essoName(esso) : ''));
  const used = new Set<string>();
  const legend = legendOf(s);
  const HEAD = 9;
  for (const x of sheets) {
    let name = sheetSafe(upperOrd(x.g.name));
    for (let i = 2; used.has(name); i++) name = sheetSafe(upperOrd(x.g.name)).slice(0, 28) + ' ' + i;
    used.add(name);
    const ws = wb.addWorksheet(name, {
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      },
    });
    const { unitHead, c0 } = headBlock(ws, s, x, days, title, look);
    bodyRows(ws, x, days, HEAD, look, s.settings);
    const foot = legendRows(ws, legend, HEAD + x.g.rows.length + 4, look);
    widths(ws, x, legend, look, s.settings);
    ws.views = [{ state: 'frozen', xSplit: FIXED, ySplit: HEAD }];
    ws.pageSetup.printTitlesRow = HEAD + ':' + HEAD;
    marks.push({
      sheet: ws.name,
      key: 'main',
      head: unitHead.slice(0, 3).map((_, i) => colName(c0) + (i + 1)),
      date: [],
      title: ['A7'],
      foot,
      cols: FIXED + Math.max(days.length, 1),
    });
  }
  const data = await fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
  return { name: fileNameOf(s.settings, 'imer', { from: o.from, to: o.to }), data, marks };
}
