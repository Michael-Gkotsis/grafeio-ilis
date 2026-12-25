// The Excel of the duty totals of a period: sheets, numbers, capitals, the day sheets and the print of one split.
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { tallyRows } from '../src/core/cadre/dutyTally';
import { soldierTally } from '../src/core/cadre/dutyTallyPeople';
import { DAY_SHEETS_MAX, dutyTotalsBook } from '../src/main/excelDutyTotals';
import { dutyTotalsArgs } from '../src/core/cadre/tallyPeriod';
import { signMade } from '../src/main/exports';
import { presetZones } from '../src/shared/docHead';
import type { AppState } from '../src/shared/domain';
import { thingsWorld } from './support/tableview-things-world';
import { TODAY, world } from './support/tableview-world';

let s: AppState;
beforeAll(() => {
  s = world(20, 75);
});

const open = async (data: Buffer) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as never);
  return wb;
};
const values = (ws: ExcelJS.Worksheet, r: number) => (ws.getRow(r).values as unknown[]).slice(1);
const find = (ws: ExcelJS.Worksheet, label: string) => {
  for (let r = 4; r <= ws.rowCount; r++) if (ws.getCell(r, 3).value === label) return r;
  throw new Error('no line ' + label);
};
const ASK = { who: 'soldiers', from: '2026-11-01', to: '2026-12-31', today: TODAY } as const;

describe('the book', () => {
  it('has the totals, months, weeks and one sheet for each month, with the name of its period', async () => {
    const b = await dutyTotalsBook(s, ASK);
    expect(b.name).toBe('ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΡΑΤΙΩΤΩΝ 01-11-2026 έως 31-12-2026.xlsx');
    const wb = await open(b.data);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'ΣΥΝΟΛΑ',
      'ΑΝΑ ΜΗΝΑ',
      'ΑΝΑ ΕΒΔΟΜΑΔΑ',
      'ΜΕΡΕΣ 11-2026',
      'ΜΕΡΕΣ 12-2026',
    ]);
    expect(b.warnings).toEqual([]);
    expect(b.marks.map((m) => m.sheet)).toEqual(wb.worksheets.map((w) => w.name));
    const ws = wb.worksheets[0];
    expect(String(ws.getCell('A1').value)).toContain('ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΤΡΑΤΙΩΤΩΝ 01/11/2026 - 31/12/2026');
    expect(values(ws, 3).slice(0, 6)).toEqual(['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΣΥΝΟΛΟ', 'ΚΑΘΗΜ.', 'ΣΚ / ΑΡΓΙΕΣ']);
    expect(ws.views[0]).toMatchObject({ state: 'frozen', xSplit: 6, ySplit: 3 });
    // every heading is in capitals
    for (const w of wb.worksheets)
      for (const h of values(w, 3)) expect(String(h)).toBe(String(h).toLocaleUpperCase('el-GR'));
  });

  it('writes the numbers of the screen', async () => {
    const rows = tallyRows(soldierTally(s).people, ASK.from, ASK.to, 'd', TODAY).filter((r) => r.active || r.total);
    const wb = await open((await dutyTotalsBook(s, ASK)).data);
    const ws = wb.worksheets[0];
    const n = find(ws, 'ΣΥΝΟΛΟ');
    expect(n).toBe(4 + rows.length);
    const sum = rows.reduce((a, r) => a + r.total, 0);
    expect(ws.getCell(n, 4).value).toBe(sum);
    expect(ws.getCell(n + 1, 4).value).toBe(Math.round((sum / rows.length) * 10) / 10);
    // the sum of a day is the number counted, not the number of codes
    const days = wb.getWorksheet('ΜΕΡΕΣ 12-2026')!;
    const want = rows.reduce((a, r) => a + (r.cells['2026-12-03']?.n || 0), 0);
    expect(days.getCell(find(days, 'ΣΥΝΟΛΟ'), 9).value).toBe(want);
    expect(days.getCell(find(days, 'ΜΕΣΟΣ ΟΡΟΣ'), 9).value).toBe('');
    // a day to come with nobody is empty, not 0
    expect(days.getCell(find(days, 'ΣΥΝΟΛΟ'), 6 + 31).value).toBe('');
  });

  it('prints only the sheets of the split', async () => {
    const names = async (only: 's' | 'd' | 'w' | 'm') =>
      (await open((await dutyTotalsBook(s, { ...ASK, only })).data)).worksheets.map((w) => w.name);
    expect(await names('s')).toEqual(['ΣΥΝΟΛΑ']);
    expect(await names('m')).toEqual(['ΑΝΑ ΜΗΝΑ']);
    expect(await names('w')).toEqual(['ΑΝΑ ΕΒΔΟΜΑΔΑ']);
    expect(await names('d')).toEqual(['ΜΕΡΕΣ 11-2026', 'ΜΕΡΕΣ 12-2026']);
  });

  it('puts a long period on more month and week sheets', async () => {
    const wb = await open((await dutyTotalsBook(s, { ...ASK, from: '2026-01-01' })).data);
    const names = wb.worksheets.map((w) => w.name);
    expect(names.filter((n) => n.startsWith('ΑΝΑ ΜΗΝΑ'))).toEqual(['ΑΝΑ ΜΗΝΑ', 'ΑΝΑ ΜΗΝΑ 2', 'ΑΝΑ ΜΗΝΑ 3']);
    expect(names.filter((n) => n.startsWith('ΑΝΑ ΕΒΔ'))).toHaveLength(4);
    // the first columns come again on each
    expect(values(wb.getWorksheet('ΑΝΑ ΕΒΔΟΜΑΔΑ 4')!, 3).slice(0, 4)).toEqual([
      'Α/Α',
      'ΒΑΘΜΟΣ',
      'ΟΝΟΜΑΤΕΠΩΝΥΜΟ',
      'ΣΥΝΟΛΟ',
    ]);
  });

  it('repeats the headings on every page, also below a header of the unit', async () => {
    const h = { id: 'h1', name: 'x', z: presetZones('full' as never, s.settings) };
    const st = { ...s, settings: { ...s.settings, heads: [h], headUse: { dutyTotals: { on: ['h1'], def: 'h1' } } } };
    const b = await dutyTotalsBook(st, { ...ASK, only: 's' });
    const r = await signMade(b.data, st, 'dutyTotals', b.marks, undefined, undefined, TODAY);
    const ws = (await open(r.data)).worksheets[0];
    const row = Number((ws.pageSetup.printTitlesRow || '').split(':')[0]);
    expect(row).toBeGreaterThan(3);
    expect(ws.getCell(row, 1).value).toBe('Α/Α');
  });

  it('keeps 24 month sheets of a long period and says so', async () => {
    const b = await dutyTotalsBook(thingsWorld(), {
      who: 'cadre',
      from: '2024-01-01',
      to: '2026-12-31',
      today: TODAY,
      only: 'd',
    });
    const wb = await open(b.data);
    expect(wb.worksheets).toHaveLength(DAY_SHEETS_MAX);
    expect(wb.worksheets[0].name).toBe('ΜΕΡΕΣ 01-2025');
    expect(b.warnings).toEqual(['Τα φύλλα «ΜΕΡΕΣ» γράφουν μόνο τους τελευταίους 24 μήνες, από 01/2025.']);
  });

  it('says «ΚΑΝΕΝΑΣ» with no people and writes no average', async () => {
    const b = await dutyTotalsBook({ ...thingsWorld(), cadreList: [] }, { ...ASK, who: 'cadre' });
    const wb = await open(b.data);
    for (const ws of wb.worksheets) {
      expect(ws.getCell(4, 1).value).toBe('ΚΑΝΕΝΑΣ');
      expect(ws.rowCount).toBe(4);
    }
  });
});

describe('the arguments', () => {
  it('refuses bad ones and takes the totals for an unknown split', () => {
    expect(dutyTotalsArgs('x', '2026-01-01', '2026-02-01', 's')).toHaveProperty('error');
    expect(dutyTotalsArgs('cadre', 'x', '2026-02-01', 's')).toHaveProperty('error');
    expect(dutyTotalsArgs('cadre', '2026-02-02', '2026-02-01', 's')).toHaveProperty('error');
    expect(dutyTotalsArgs('cadre', '2000-01-01', '2026-02-01', 's')).toHaveProperty('error');
    expect(dutyTotalsArgs('soldiers', '2026-01-01', '2026-02-01', 'zz')).toMatchObject({ split: 's' });
  });
});
