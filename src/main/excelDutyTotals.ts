// The Excel book «ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΡΑΤΙΩΤΩΝ / ΣΤΕΛΕΧΩΝ» of a period: a NEW file with the totals per service,
// per month, per week, and every day (one sheet per month).
//
// Purpose: `dutyTotalsBook` (the whole book, or only the sheets of one split for the print).
// Does NOT: count duties (core/cadre/dutyTally.ts), write the file or open it (features/exports).
// Owner layer: main (architecture); inside the excel bundle. It does not touch the monthly check (excelCheck.ts).
// Why: the same numbers as the screen, for everybody (the search of the screen never cuts the paper).
// Covering test: test/duty-totals-excel.test.ts.
import type ExcelJS from 'exceljs';
import { addDays, dm, dmy, MONTHS, weekday, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { isHol } from '../shared/rules';
import { upper } from '../shared/text';
import { fileNameOf } from '../shared/fileNames';
import { bucketsOf, tallyRows, tallyShown, type Split, type TallyCol, type TallyRow } from '../core/cadre/dutyTally';
import { cadreTally, soldierTally } from '../core/cadre/dutyTallyPeople';
import { fitBook } from './xlsx';
import { addSheets, border, GREY, lookOf, newBook, type Made } from './excelKit';

/** The most months that get a «ΜΕΡΕΣ» sheet (the newest ones). */
export const DAY_SHEETS_MAX = 24;
/** The columns before the first middle column: Α/Α, rank, name and the three sums. */
const LEAD_HEAD = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΣΥΝΟΛΟ', 'ΚΑΘΗΜ.', 'ΣΚ / ΑΡΓΙΕΣ'];
const FIXED = LEAD_HEAD.length;
/** The most months and weeks on one sheet, so that the letters on A4 landscape stay readable. */
const MONTHS_A_SHEET = 4;
const WEEKS_A_SHEET = 14;

/** What to make. */
export interface DutyTotalsAsk {
  who: 'soldiers' | 'cadre';
  from: ISODate;
  to: ISODate;
  /** the day of the file (also «today» of the last / next duty) */
  today: ISODate;
  /** only the sheets of this split (the print) */
  only?: Split;
}

/** One middle column. */
interface Column {
  head: string;
  cell: (r: TallyRow) => number | string;
  /** the total of the column; undefined = the sum of the numbers of its cells */
  sum?: (rows: TallyRow[]) => number | string;
  /** no mean under it (codes) */
  noMean?: boolean;
}

/** One sheet before it is written. */
interface Plan {
  name: string;
  rows: TallyRow[];
  cols: Column[];
  ends?: boolean;
  /** the days of a «ΜΕΡΕΣ» sheet, one per middle column */
  days?: ISODate[];
}

const count = (id: string, head: string): Column => ({ head, cell: (r) => r.cells[id]?.n || 0 });
const lead: Column[] = [
  { head: 'ΣΥΝΟΛΟ', cell: (r) => r.total },
  { head: 'ΚΑΘΗΜ.', cell: (r) => r.week },
  { head: 'ΣΚ / ΑΡΓΙΕΣ', cell: (r) => r.hol },
];

function monthColumns(months: string[], years: boolean): Column[] {
  return months.flatMap((m) => [
    count(m, upper(MONTHS[+m.slice(5) - 1]) + ' ' + m.slice(0, 4)),
    { head: 'ΑΡΓΙΕΣ ' + m.slice(5) + (years ? '/' + m.slice(2, 4) : ''), cell: (r) => r.cells[m]?.hol || 0 },
  ]);
}

function weekColumns(weeks: string[], years: boolean): Column[] {
  const day = (d: ISODate) => dm(d) + (years ? '/' + d.slice(2, 4) : '');
  return weeks.map((w) => count(w, day(w) + ' - ' + day(addDays(w, 6))));
}

/** One day: the codes of each person; under it how many duties, empty for a day to come with nobody. */
const dayColumn = (d: ISODate, today: ISODate): Column => ({
  head: String(+d.slice(8)),
  cell: (r) => r.cells[d]?.codes.join('/') || '',
  sum: (rows) => {
    const n = rows.reduce((a, r) => a + (r.cells[d]?.n || 0), 0);
    return n || d <= today ? n : '';
  },
  noMean: true,
});

/** A long period goes on more sheets («ΑΝΑ ΕΒΔΟΜΑΔΑ 2»), each with the same first columns. */
const sheetsOf = (name: string, rows: TallyRow[], buckets: string[], size: number, colsOf: (b: string[]) => Column[]) =>
  Array.from({ length: Math.ceil(buckets.length / size) }, (_, i) => ({
    name: i ? name + ' ' + (i + 1) : name,
    rows,
    cols: colsOf(buckets.slice(i * size, (i + 1) * size)),
  }));

/** The sheets of the book, in order. */
function plans(s: AppState, ask: DutyTotalsAsk, warnings: string[]): Plan[] {
  const { people, cols } = ask.who === 'cadre' ? cadreTally(s) : soldierTally(s);
  const { from, to, today, only } = ask;
  const rowsOf = (by: Split) => tallyShown(tallyRows(people, from, to, by, today));
  const years = from.slice(0, 4) !== to.slice(0, 4);
  const months = bucketsOf(from, to, 'm');
  const want = (by: Split) => !only || only === by;
  const out: Plan[] = [];
  const service = (c: TallyCol) => count(c.id, upper(c.short));
  if (want('s')) out.push({ name: 'ΣΥΝΟΛΑ', rows: rowsOf('s'), cols: cols.map(service), ends: true });
  if (want('m')) out.push(...sheetsOf('ΑΝΑ ΜΗΝΑ', rowsOf('m'), months, MONTHS_A_SHEET, (b) => monthColumns(b, years)));
  if (want('w')) {
    const weeks = bucketsOf(from, to, 'w');
    out.push(...sheetsOf('ΑΝΑ ΕΒΔΟΜΑΔΑ', rowsOf('w'), weeks, WEEKS_A_SHEET, (b) => weekColumns(b, years)));
  }
  if (!want('d')) return out;
  const shown = months.slice(-DAY_SHEETS_MAX);
  if (shown.length < months.length)
    warnings.push(
      'Τα φύλλα «ΜΕΡΕΣ» γράφουν μόνο τους τελευταίους ' +
        DAY_SHEETS_MAX +
        ' μήνες, από ' +
        shown[0].slice(5) +
        '/' +
        shown[0].slice(0, 4) +
        '.',
    );
  const rows = rowsOf('d');
  const days = bucketsOf(from, to, 'd');
  for (const m of shown) {
    const ds = days.filter((d) => d.startsWith(m));
    const name = 'ΜΕΡΕΣ ' + m.slice(5) + '-' + m.slice(0, 4);
    out.push({ name, rows, cols: ds.map((d) => dayColumn(d, today)), days: ds });
  }
  return out;
}

const mean = (sum: number, of: number) => Math.round((sum / of) * 10) / 10;

/** The values of a sheet: one line per person, then «ΣΥΝΟΛΟ» and «ΜΕΣΟΣ ΟΡΟΣ» (none when there is nobody). */
function values(p: Plan): (string | number)[][] {
  const all = [...lead, ...p.cols];
  const tail = p.ends ? ['', ''] : [];
  const rows = p.rows.map((r, i) => [
    i + 1,
    r.rank,
    r.name,
    ...all.map((c) => c.cell(r)),
    ...(p.ends ? [r.last ? dmy(r.last) : '', r.next ? dmy(r.next) : ''] : []),
  ]);
  if (!rows.length) return rows;
  const sumOf = (c: Column) => p.rows.reduce((n, r) => n + Number(c.cell(r)), 0);
  const sums = all.map((c) => (c.sum ? c.sum(p.rows) : sumOf(c)));
  const means = all.map((c) => (c.noMean ? '' : mean(sumOf(c), p.rows.length)));
  return [...rows, ['', '', 'ΣΥΝΟΛΟ', ...sums, ...tail], ['', '', 'ΜΕΣΟΣ ΟΡΟΣ', ...means, ...tail]];
}

/** Bold sum lines, names on the left, and the first columns and the headings stay on the screen. */
function finish(ws: ExcelJS.Worksheet, p: Plan) {
  const n = p.rows.length;
  for (let r = 4; n && r <= 5 + n; r++) {
    const name = ws.getRow(r).getCell(3);
    name.alignment = { ...name.alignment, horizontal: 'left' };
    if (r > 3 + n)
      ws.getRow(r).eachCell((c) => {
        c.font = { ...c.font, bold: true };
      });
  }
  ws.views = [{ state: 'frozen', xSplit: FIXED, ySplit: 3 }];
}

/** A «ΜΕΡΕΣ» sheet: narrow columns, smaller letters, exact seat codes, weekends and holidays grey. */
function finishDays(ws: ExcelJS.Worksheet, p: Plan, s: AppState) {
  const size = Math.min(10, lookOf(s).Z);
  const last = ws.rowCount;
  ws.getColumn(1).width = 4.5;
  ws.getColumn(2).width = 9;
  ws.getColumn(4).width = ws.getColumn(5).width = 8;
  ws.getColumn(6).width = 8.5;
  for (const [j, d] of p.days!.entries()) {
    const col = FIXED + 1 + j;
    let longest = 2;
    for (const [i, r] of p.rows.entries()) {
      const code = r.cells[d]?.codes.join('/') || '';
      // seat codes are exact (e.g. «Θ1α»), as in the monthly check
      if (code) ws.getRow(4 + i).getCell(col).value = code;
      longest = Math.max(longest, code.length);
    }
    ws.getColumn(col).width = Math.min(10, Math.max(4, longest * 1.1 + 1));
    for (let r = 3; r <= last; r++) {
      const c = ws.getRow(r).getCell(col);
      c.font = { ...c.font, size };
      c.alignment = { horizontal: 'center', vertical: 'middle', shrinkToFit: true };
      c.border = border;
      if (isHol(s.settings, d)) c.fill = GREY[weekday(d) % 6 ? 'hol' : 'we'];
    }
  }
}

/** The book of the duties of a period, with its marks for the header and the signatures. */
export async function dutyTotalsBook(s: AppState, ask: DutyTotalsAsk): Promise<Made & { warnings: string[] }> {
  const warnings: string[] = [];
  const list = plans(s, ask, warnings);
  const wb = newBook(ask.today);
  const who = ask.who === 'cadre' ? 'ΣΤΕΛΕΧΩΝ' : 'ΣΤΡΑΤΙΩΤΩΝ';
  const title = 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + who + ' ' + dmy(ask.from) + ' - ' + dmy(ask.to);
  const sheets = list.map((p) => ({
    name: p.name,
    title,
    head: [...LEAD_HEAD, ...p.cols.map((c) => c.head), ...(p.ends ? ['ΤΕΛΕΥΤΑΙΑ', 'ΕΠΟΜΕΝΗ'] : [])],
    rows: values(p),
  }));
  // the headings (row 3) repeat on every page, also below a designed header
  const marks = addSheets(wb, s, sheets, 'main').map((m) => ({ ...m, repeat: 3 }));
  for (const [i, ws] of wb.worksheets.entries()) {
    finish(ws, list[i]);
    if (list[i].days) finishDays(ws, list[i], s);
  }
  const data = await fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
  const id = ask.who === 'cadre' ? 'dutyCadre' : 'dutySoldiers';
  return { name: fileNameOf(s.settings, id, { from: ask.from, to: ask.to }), data, marks, warnings };
}
