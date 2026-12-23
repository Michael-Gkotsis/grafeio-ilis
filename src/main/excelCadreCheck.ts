// The Excel book «ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΕΛΕΧΩΝ» (prototype): totals, months, days.
import { dmy, MONTHS, weekday, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { rankTxt } from '../shared/ranks';
import { cadreTally, type TallyRow } from '../core/cadre/dutyTally';
import { fitBook } from './xlsx';
import { addSheets, newBook } from './excelKit';

const DAYS = ['ΚΥΡΙΑΚΗ', 'ΔΕΥΤΕΡΑ', 'ΤΡΙΤΗ', 'ΤΕΤΑΡΤΗ', 'ΠΕΜΠΤΗ', 'ΠΑΡΑΣΚΕΥΗ', 'ΣΑΒΒΑΤΟ'];
export async function cadreCheckBook(s: AppState, from: ISODate, to: ISODate, today: ISODate): Promise<Buffer> {
  const t = cadreTally(s, from, to, today);
  const wb = newBook(today);
  const who = (r: TallyRow, i: number) => [i + 1, rankTxt(r.c), r.c.last + ' ' + r.c.first];
  const tot = (f: (r: TallyRow) => number) => t.rows.reduce((n, r) => n + f(r), 0);
  const mean = (n: number) => Math.round((n / t.rows.length) * 10) / 10;
  const first = Object.keys({}).length ? '' : t.months[0], lastM = t.months[t.months.length - 1];
  const title = 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΕΛΕΧΩΝ ' + `01/${first.slice(5)}/${first.slice(0, 4)} - 31/${lastM.slice(5)}/${lastM.slice(0, 4)}`;
  const F: ((r: TallyRow) => number)[] = [(r) => r.total, (r) => r.total - r.hol, (r) => r.hol, ...t.cols.map((c) => (r: TallyRow) => r.bySvc[c.id] || 0)];
  const M: ((r: TallyRow) => number)[] = t.months.flatMap((m) => [(r: TallyRow) => r.byMonth[m]?.n || 0, (r: TallyRow) => r.byMonth[m]?.hol || 0]);
  const mh = t.months.flatMap((m) => { const l = MONTHS[+m.slice(5) - 1] + ' ' + m.slice(0, 4); return [l.toUpperCase().normalize('NFD').replace(/\u0301/g, ''), 'ΑΡΓΙΕΣ ' + m.slice(5)]; });
  addSheets(wb, s, [
    { name: 'ΣΥΝΟΛΑ', title, head: ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΣΥΝΟΛΟ', 'ΚΑΘΗΜΕΡΙΝΕΣ', 'ΣΚ ΚΑΙ ΑΡΓΙΕΣ', ...t.cols.map((c) => c.short), 'ΤΕΛΕΥΤΑΙΑ', 'ΕΠΟΜΕΝΗ'],
      rows: [...t.rows.map((r, i) => [...who(r, i), ...F.map((f) => f(r)), r.last ? dmy(r.last) : '', r.next ? dmy(r.next) : '']), ['', '', 'ΣΥΝΟΛΟ', ...F.map(tot), '', ''], ['', '', 'ΜΕΣΟΣ ΟΡΟΣ', ...F.map((f) => mean(tot(f))), '', '']] },
    { name: 'ΑΝΑ ΜΗΝΑ', title, head: ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', ...mh, 'ΣΥΝΟΛΟ', 'ΣΚ ΚΑΙ ΑΡΓΙΕΣ'], rows: [...t.rows.map((r, i) => [...who(r, i), ...M.map((f) => f(r)), r.total, r.hol]), ['', '', 'ΣΥΝΟΛΟ', ...M.map(tot), tot(F[0]), tot(F[2])]] },
    { name: 'ΗΜΕΡΕΣ', title, head: ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΗΜΕΡΟΜΗΝΙΑ', 'ΗΜΕΡΑ', 'ΥΠΗΡΕΣΙΑ', 'ΑΡΓΙΑ'], rows: t.rows.flatMap((r) => r.days.map((d) => [rankTxt(r.c), r.c.last + ' ' + r.c.first, dmy(d.d), DAYS[weekday(d.d)], d.codes.join('/'), d.hol])).map((x, i) => [i + 1, ...x]) },
  ] as Parameters<typeof addSheets>[2], 'cadreCheck');
  for (const ws of wb.worksheets.slice(0, 2)) {
    const n = 3 + t.rows.length;
    for (let r = n + 1; r <= ws.rowCount; r++) ws.getRow(r).eachCell((c) => { c.font = { ...c.font, bold: true }; });
  }
  for (const ws of wb.worksheets) for (let r = 4; r <= ws.rowCount; r++) { const c = ws.getRow(r).getCell(3); c.alignment = { ...c.alignment, horizontal: 'left' }; }
  return fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
}
