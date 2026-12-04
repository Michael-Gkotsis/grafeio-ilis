// Έντυπα › «Ανέβασε Excel…» με αρχείο που έχει ήδη παλιά λίστα (Michael, 4/12): οι παλιές γραμμές δεν μένουν κάτω από τη νέα
import { describe, it, expect } from 'vitest';
import { Workbook } from '../src/main/xlsx';
import { fillReport, inspectTemplate } from '../src/main/reports';
import { defaultPick, type Report } from '../src/shared/reports';
import { fakeState } from './fixtures';

const D = '2026-12-04';
const rep = (x: Partial<Report>): Report => ({
  id: 'r1',
  name: 'Λίστα',
  tpl: 't1',
  kind: 'people',
  sheet: '',
  head: 1,
  cols: [],
  cells: [],
  pick: defaultPick(),
  sort: 'name',
  day: 'today',
  out: 'file',
  ...x,
});

// επικεφαλίδες στη γραμμή 1 (χωρίς Α/Α, που θα τις έκανε ήδη «έτοιμες»), 9 γραμμές με παλιά ονόματα, και (προαιρετικά) γραμμή ΣΥΝΟΛΟ με τύπο από κάτω
async function oldList(total: boolean): Promise<Buffer> {
  const wb = await Workbook.blank('ΛΙΣΤΑ');
  const ws = await wb.sheet(0);
  const head = await wb.style({ b: true, border: true }),
    cell = await wb.style({ border: true });
  ['ΘΑΛΑΜΟΣ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((h, i) => {
    ws.set('ABC'[i] + '1', h).setStyle('ABC'[i] + '1', head);
  });
  for (let k = 1; k <= 9; k++) {
    const r = k + 1;
    ws.set('A' + r, String(10 + (k % 3)))
      .set('B' + r, 'ΣΤΡ')
      .set('C' + r, 'ΠΑΛΙΟΣ ' + k);
    for (const c of 'ABC') ws.setStyle(c + r, cell);
  }
  if (total) ws.set('B12', 'ΣΥΝΟΛΟ').setFormula('C12', 'COUNTA(C2:C10)');
  return wb.save();
}
type Ws = Awaited<ReturnType<Workbook['sheet']>>;
const names = (ws: Ws, from: number, to: number) => {
  const out: string[] = [];
  for (let r = from; r <= to; r++) out.push(String(ws.get('C' + r) ?? ''));
  return out;
};

describe('Έντυπα: αρχείο με παλιά λίστα', () => {
  it('οι 9 παλιές γραμμές μετρούν ως έτοιμες', async () => {
    const insp = await inspectTemplate(await oldList(false), 'people');
    expect(insp.data).toBe(2);
    expect(insp.prepared).toBe(9);
  });
  it('περισσότεροι από τις παλιές: κανένα παλιό όνομα δεν μένει', async () => {
    const tpl = await oldList(false);
    const s = fakeState(20);
    const insp = await inspectTemplate(tpl, 'people');
    const r = rep({
      sheet: insp.sheet,
      head: insp.head,
      cols: insp.headers.map((h) => ({ c: h.c, f: h.f!, h: h.text })),
    });
    const ws = await (
      await Workbook.open(
        (
          await fillReport(
            tpl,
            s,
            r,
            s.people.map((p) => p.id),
            D,
          )
        ).data,
      )
    ).sheet(0);
    const all = names(ws, 2, 40);
    expect(all.some((x) => x.startsWith('ΠΑΛΙΟΣ'))).toBe(false);
    expect(all.filter(Boolean).length).toBe(20);
  });
  it('λιγότεροι από τις παλιές: οι υπόλοιπες αδειάζουν, ή σβήνονται με «trim»· το ΣΥΝΟΛΟ μένει', async () => {
    const tpl = await oldList(true);
    const s = fakeState(5);
    const insp = await inspectTemplate(tpl, 'people');
    expect(insp.prepared).toBe(9);
    const r = rep({
      sheet: insp.sheet,
      head: insp.head,
      cols: insp.headers.map((h) => ({ c: h.c, f: h.f!, h: h.text })),
    });
    let ws = await (await Workbook.open((await fillReport(tpl, s, r, [1, 2, 3], D)).data)).sheet(0);
    expect(names(ws, 2, 10).filter(Boolean).length).toBe(3);
    expect(names(ws, 2, 10).some((x) => x.startsWith('ΠΑΛΙΟΣ'))).toBe(false);
    expect(ws.get('B12')).toBe('ΣΥΝΟΛΟ');
    ws = await (await Workbook.open((await fillReport(tpl, s, { ...r, trim: true }, [1, 2, 3], D)).data)).sheet(0);
    expect(names(ws, 2, 4).filter(Boolean).length).toBe(3);
    expect(ws.get('B6')).toBe('ΣΥΝΟΛΟ');
  });
});
