// P-150 «Ημερολόγιο κωλυομένων»: the whole-month range and the columns ΠΑΤΡΩΝΥΜΟ / ΘΑΛ. (Michael 10/12; fake names only).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { monthRange, monthShift } from '../src/core/statuses/imerMonth';
import { imerDays } from '../src/shared/imer';
import { imerBook } from '../src/main/excel';
import { readBook } from '../src/main/sources';
import { fakeState } from './fixtures';

afterEach(() => {
  vi.useRealTimers();
});

describe('the month range', () => {
  it('first and last day, 31-day month and February', () => {
    expect(monthRange('2026-12-21')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthRange('2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(monthRange('2028-02-29')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2026-11-30')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
  it('moves by month, also over the change of the year', () => {
    expect(monthShift('2026-12-01', 1)).toBe('2027-01-01');
    expect(monthShift('2027-01-01', -1)).toBe('2026-12-01');
    expect(monthShift('2026-03-31', -1)).toBe('2026-02-01');
    expect(monthShift('2026-12-21', 0)).toBe('2026-12-01');
  });
  it('a month fits in the 62 days of imerDays', () => {
    const s = fakeState(2);
    const r = monthRange('2026-12-15');
    expect(imerDays(s, r.from, r.to, true)).toHaveLength(31);
  });
});

describe('the Excel', () => {
  const make = async (all: boolean) => {
    const s = fakeState(8);
    s.people[1].father = 'ΠΕΤΡΟΣ';
    s.people[1].room = 3;
    s.people[2].room = null;
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-03T10:00:00') });
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ilis-p150-')), 'x.xlsx');
    const m = await imerBook(s, { from: '2026-11-01', to: '2026-11-30', all });
    fs.writeFileSync(f, m.data);
    return { s, m, book: await readBook(f) };
  };
  it('has the headings, the father and the room on every row, in capitals', async () => {
    const { s, book } = await make(true);
    const rows = book.sheets[0].rows.map((r) => r.map((c) => String(c ?? '')));
    const head = rows.find((r) => r[0] === 'Α/Α')!;
    expect(head.slice(0, 8)).toEqual(['Α/Α', 'ΒΑΘΜΟΣ', 'Ο-Σ', 'ΕΠΙΘΕΤΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΘΑΛ.', '1']);
    expect(head).toHaveLength(7 + 30);
    const second = rows.find((r) => r[3] === s.people[1].last)!;
    expect(second[5]).toBe('ΠΕΤΡΟΣ');
    expect(second[6]).toBe('Θ3');
    expect(second[4]).toBe(s.people[1].first); // no «του …» any more
    const every = book.sheets.flatMap((sh) => sh.rows.map((r) => r.map((c) => String(c ?? ''))));
    const none = every.find((r) => r[3] === s.people[2].last)!;
    expect(none[6] ?? '').toBe('');
    const data = rows.filter((r) => /^\d+$/.test(r[0]) && r[3]);
    expect(data.every((r) => r[5] === r[5].toUpperCase())).toBe(true);
  });
  it('freezes 7 columns and keeps the totals under their days', async () => {
    const { m, book } = await make(true);
    expect(m.marks[0].cols).toBe(7 + 30);
    const rows = book.sheets[0].rows.map((r) => r.map((c) => String(c ?? '')));
    const head = rows.find((r) => r[0] === 'Α/Α')!;
    const p = rows.find((r) => r[0] === 'ΣΥΝΟΛΟ' && r[2] === 'Π')!;
    const col = head.indexOf('2'); // 2 November, a past day
    expect(Number(p[col])).toBeGreaterThan(0);
    expect(p.slice(3, 7).every((v) => v === '')).toBe(true);
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(m.data as never);
    expect((wb.worksheets[0].views[0] as { xSplit?: number }).xSplit).toBe(7);
  });
});
