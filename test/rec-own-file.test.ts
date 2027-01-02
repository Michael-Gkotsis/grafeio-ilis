// A form on a file of the user with records (vehicles) and with columns of «Αναλύσεις»: what the app reads in the
// headings, what a switch of the table keeps, and the written file.
import { describe, expect, it } from 'vitest';
import { recList } from '../src/core/reports/recResolve';
import { setFileTable } from '../src/core/reports/recTable';
import { upper } from '../src/core/lib/text';
import { headReader } from '../src/main/reportHeadGuess';
import { inspectTemplate } from '../src/main/reports';
import { Workbook } from '../src/main/xlsx';
import { fnsNext } from '../src/renderer/shared/lib/functions';
import { colsFrom } from '../src/renderer/pages/reports/model/draft';
import { fitGuesses } from '../src/renderer/pages/reports/model/xOffer';
import type { Report } from '../src/core/model/reportTypes';
import { body, built, col, emptyForm, filled, recForm, TODAY } from './support/rec-paper';
import { thingsWorld, WHEN } from './support/tableview-things-world';

const HEADS = ['ΠΙΝΑΚΙΔΑ', 'ΤΥΠΟΣ', 'Κατάσταση', 'ΧΙΛΙΟΜΕΤΡΑ', 'ΠΑΡΑΤΗΡΗΣΗ ΜΟΝΑΔΑΣ'];
const month = { v: 1 as const, of: 'vehicle' as const, period: { k: 'month' as const } };

// a file of the user: a title and a row of headings the unit wrote, with no data rows
async function fileWith(heads: string[]) {
  const s = thingsWorld();
  const { tpl, r } = await built(
    s,
    heads.map(() => col('blank', 'Χ')),
    emptyForm('people'),
  );
  const wb = await Workbook.open(tpl);
  const ws = await wb.sheet(r.sheet);
  r.cols.forEach((c, i) => ws.set(String.fromCharCode(64 + c.c) + r.head, heads[i]));
  return { s, buf: await wb.save(), sheet: r.sheet, head: r.head };
}
const readAs = (s: ReturnType<typeof thingsWorld>, of?: 'vehicle') => headReader(of ? 'blank' : 'people', [], s, of);

describe('records on a file of the user', () => {
  it('finds the row of the headings and the columns of the thing by their names', async () => {
    const f = await fileWith(HEADS);
    const got = await inspectTemplate(f.buf, 'blank', undefined, undefined, readAs(f.s, 'vehicle'));
    expect(got.head).toBe(f.head);
    expect(got.headers.map((h) => h.f)).toEqual(['x:label', 'x:veh.type', 'x:veh.state', 'x:veh.km', null]);
    // distances are written with dots, as on the form the app makes
    expect(colsFrom(got).find((c) => c.f === 'x:veh.km')?.o).toEqual({ dot: true });
  });

  it('writes one row for each record and grows past the one row of the file', async () => {
    const f = await fileWith(HEADS);
    const got = await inspectTemplate(f.buf, 'blank', undefined, undefined, readAs(f.s, 'vehicle'));
    const form: Report = { ...recForm(month), sheet: got.sheet, head: got.head, cols: colsFrom(got), sigs: [] };
    const p = await filled(f.s, f.buf, form, TODAY);
    const plates = recList(f.s, form, TODAY, WHEN);
    const n = plates.length;
    expect(n).toBeGreaterThan(1);
    const rows = body(p.grid, HEADS, n);
    expect(rows.map((r) => r[0])).toEqual(plates.map((x) => upper(x)));
    expect(rows.every((r) => r[4] === null)).toBe(true);
  });

  it('a file of soldiers keeps every old guess and takes a column of «Αναλύσεις» where no old one reads', async () => {
    const f = await fileWith(['ΕΠΩΝΥΜΟ', 'ΒΑΘΜΟΣ', 'ΥΠΗΡΕΣΙΕΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ']);
    const before = await inspectTemplate(f.buf, 'people');
    const got = await inspectTemplate(f.buf, 'people', undefined, undefined, readAs(f.s));
    got.headers.forEach((h, i) => {
      if (before.headers[i].f) expect(h.f).toBe(before.headers[i].f);
    });
  });

  it('does not offer a column of a closed function', async () => {
    const f = await fileWith(HEADS);
    const got = await inspectTemplate(f.buf, 'blank', undefined, undefined, readAs(f.s, 'vehicle'));
    const closed = { ...f.s, settings: { ...f.s.settings, hide: fnsNext({ hide: [] }, ['vehicles'], true) } };
    expect(fitGuesses(f.s, 'blank', 'vehicle', got).headers.filter((h) => h.f)).toHaveLength(4);
    expect(fitGuesses(closed, 'blank', 'vehicle', got).headers.flatMap((h) => (h.f ? [h.f] : []))).toEqual(['x:label']);
  });
});

describe('the switch of a table of a file', () => {
  it('a list becomes a table of records and back, and leaves nothing behind', () => {
    const list = emptyForm('people', { split: 'room', cols: [col('name') as never] });
    const recs = setFileTable(list, 0, { of: 'vehicle' });
    expect([recs.kind, recs.rec?.of, recs.split, recs.sort]).toEqual(['blank', 'vehicle', 'none', 'pick']);
    const back = setFileTable(recs, 0, { kind: 'people' });
    expect([back.kind, back.rec, back.pick.mode]).toEqual(['people', undefined, 'all']);
  });
});

describe('the heading of a column of «Αναλύσεις» in every list with people', () => {
  const s = thingsWorld();
  it.each(['people', 'status', 'duty', 'weapon', 'wmove'] as const)('%s reads «ΚΡΕΒΑΤΙ» and «ΦΟΡΙΑΜΟΣ»', (kind) => {
    const read = headReader(kind, [], s);
    expect([read.key('ΚΡΕΒΑΤΙ'), read.key('Φοριαμός')]).toEqual(['x:f.bed', 'x:f.locker']);
  });
  it('a list with both keeps to the columns of the soldiers, and «Κενός πίνακας» keeps its own headings', () => {
    expect(headReader('duty', [], s).key('ΜΕΝΕΙ ΣΤΗ ΜΟΝΑΔΑ')).toBeNull();
    expect(headReader('blank', [], s).key('ΚΡΕΒΑΤΙ')).toBe(headReader('blank').key('ΚΡΕΒΑΤΙ'));
  });
});
