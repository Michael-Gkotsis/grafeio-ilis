// The Excel book «ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ» of a period (prototype): totals, months, weeks, days.
import { addDays, dm, dmy, MONTHS, weekday, type ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import { isHol } from '../shared/rules';
import { bucketsOf, cadrePeople, tallyRows, type TallyCol, type TallyPerson, type TallyRow } from '../core/cadre/dutyTally';
import { fitBook } from './xlsx';
import { addSheets, border, GREY, newBook } from './excelKit';

const plain = (t: string) => t.toUpperCase().normalize('NFD').replace(/\u0301/g, '').normalize('NFC');
export async function cadreCheckBook(s: AppState, from: ISODate, to: ISODate, today: ISODate, given?: { people: TallyPerson[]; cols: TallyCol[] }): Promise<Buffer> {
  const { people, cols } = given || cadrePeople(s);
  const wb = newBook(today);
  const title = (given ? 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΡΑΤΙΩΤΩΝ ' : 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΕΛΕΧΩΝ ') + dmy(from) + ' - ' + dmy(to);
  type F = (r: TallyRow) => number | string;
  const lead: F[] = [(r) => r.total, (r) => r.total - r.hol, (r) => r.hol];
  const LH = ['ΣΥΝΟΛΟ', 'ΚΑΘΗΜ.', 'ΣΚ / ΑΡΓΙΕΣ'];
  const sheet = (name: string, by: 's' | 'm' | 'w' | 'd', head: string[], cells: F[], ends = false) => {
    const rows = tallyRows(people, from, to, by, today);
    const all = [...lead, ...cells];
    const sum = (f: F) => rows.reduce((n, r) => n + (Number(f(r)) || 0), 0);
    const day = by === 'd';
    return { name, title, head: ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', ...LH, ...head, ...(ends ? ['ΤΕΛΕΥΤΑΙΑ', 'ΕΠΟΜΕΝΗ'] : [])],
      rows: [...rows.map((r, i) => [i + 1, r.rank, r.name, ...all.map((f) => f(r)), ...(ends ? [r.last ? dmy(r.last) : '', r.next ? dmy(r.next) : ''] : [])]),
        ['', '', 'ΣΥΝΟΛΟ', ...all.map((f, i) => (day && i > 2 ? rows.reduce((n, r) => n + (f(r) ? String(f(r)).split('/').length : 0), 0) : sum(f))), ...(ends ? ['', ''] : [])],
        ['', '', 'ΜΕΣΟΣ ΟΡΟΣ', ...all.map((f, i) => (day && i > 2 ? '' : Math.round((sum(f) / rows.length) * 10) / 10)), ...(ends ? ['', ''] : [])]] };
  };
  const months = bucketsOf(from, to, 'm'), weeks = bucketsOf(from, to, 'w');
  const list = [
    sheet('ΣΥΝΟΛΑ', 's', cols.map((c) => plain(c.short)), cols.map((c) => (r) => r.cells[c.id]?.n || 0), true),
    sheet('ΑΝΑ ΜΗΝΑ', 'm', months.flatMap((m) => [plain(MONTHS[+m.slice(5) - 1]) + ' ' + m.slice(0, 4), 'ΑΡΓΙΕΣ ' + m.slice(5)]), months.flatMap((m): F[] => [(r) => r.cells[m]?.n || 0, (r) => r.cells[m]?.hol || 0])),
    sheet('ΑΝΑ ΕΒΔΟΜΑΔΑ', 'w', weeks.map((w) => dm(w) + ' - ' + dm(addDays(w, 6))), weeks.map((w): F => (r) => r.cells[w]?.n || 0)),
    ...months.map((m) => { const ds = bucketsOf(from, to, 'd').filter((d) => d.startsWith(m)); const x = sheet('ΜΕΡΕΣ ' + m.slice(5) + '-' + m.slice(0, 4), 'd', ds.map((d) => String(+d.slice(8))), ds.map((d): F => (r) => r.cells[d]?.codes.join('/') || '')); return { ...x, ds }; }),
  ];
  addSheets(wb, s, list as Parameters<typeof addSheets>[2], 'cadreCheck');
  for (const [i, ws] of wb.worksheets.entries()) {
    const n = 3 + people.length;
    for (let r = n + 1; r <= n + 2; r++) ws.getRow(r).eachCell((c) => { c.font = { ...c.font, bold: true }; });
    for (let r = 4; r <= n + 2; r++) { const c = ws.getRow(r).getCell(3); c.alignment = { ...c.alignment, horizontal: 'left' }; }
    ws.views = [{ state: 'frozen', xSplit: 6, ySplit: 3 }];
    const ds = (list[i] as { ds?: string[] }).ds;
    for (const [j, d] of (ds || []).entries()) {
      ws.getColumn(7 + j).width = 7;
      if (isHol(s.settings, d)) for (let r = 3; r <= n + 2; r++) { const c = ws.getRow(r).getCell(7 + j); c.fill = GREY[weekday(d) % 6 ? 'hol' : 'we']; c.border = border; }
    }
  }
  return fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
}
