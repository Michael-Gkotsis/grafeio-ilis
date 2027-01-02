// Duty check with one sheet per month and no year in any title: last year's filled sheet is not this year's; an empty
// sheet made early is the new month; weekday headings tell the year. Made-up people only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { lastYears, otherMonthSheets, readSheetsText } from '../src/core/excel-in/dutyMonths';
import { sheetMonth } from '../src/core/excel-in/sheetMonth';
import { writeGroupMonths } from '../src/main/dutyMonthsWrite';
import { readBook, type SourceMeta } from '../src/main/sources';
import { Workbook, colName } from '../src/main/xlsx';
import type { AppState } from '../src/shared/domain';
import type { RawSheet } from '../src/shared/roster';
import { bestFor, type SourceBinding } from '../src/shared/sources';
import { fakeState } from './fixtures';

const s = fakeState(12);
const C1 = 12;
const HEAD = [
  'Α/Α',
  'ΒΘΜ',
  'Ο-Σ',
  'ΕΠΩΝΥΜΟ',
  'ΟΝΟΜΑ',
  'ΘΑΛΑΜΟΣ',
  'ΑΡΓΕΙΑ',
  'ΚΑΘΗΜΕΡΙΝΗ',
  'ΣΥΝΟΛΟ',
  'ΣΚΟΠΙΑ',
  'ΜΑΓΕΙΡΕΙΑ',
  'ΘΑΛΑΜΟΦΥΛΑΚΑΣ',
];
function monthSheet(name: string, title: string, cells: Record<string, string> = {}, weekdaysOf?: number): RawSheet {
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const week = days.map(
    (d) => ['ΚΥ', 'ΔΕ', 'ΤΡ', 'ΤΕ', 'ΠΕ', 'ΠΑ', 'ΣΑ'][new Date(Date.UTC(weekdaysOf || 2000, 0, +d)).getUTCDay()],
  );
  return {
    name,
    rows: [
      weekdaysOf ? [title, ...Array.from({ length: C1 - 1 }, () => null), ...week] : [title],
      [...HEAD, ...days],
      ...s.people
        .slice(0, 6)
        .map((p, i) => [
          i + 1,
          p.rank,
          p.spec,
          p.last,
          p.first,
          p.room,
          0,
          0,
          0,
          0,
          0,
          0,
          ...days.map((d) => cells[i + ':' + d] || null),
        ]),
    ],
  };
}
const bindOf = (sh: RawSheet): SourceBinding => {
  const x = bestFor('duties', [sh])!;
  return { file: 'x.xlsx', sheet: sh.name, header: x.header, cols: x.cols, write: true };
};
const JAN = 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΙΑΝΟΥΑΡΙΟΥ';
const oldJan = monthSheet('ΙΑΝΟΥΑΡΙΟΣ', JAN, { '0:3': 'Θ1α' });
const emptyJan = monthSheet('ΙΑΝΟΥΑΡΙΟΣ', JAN);
const dec = monthSheet('ΔΕΚΕΜΒΡΙΟΣ', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΔΕΚΕΜΒΡΙΟΥ', { '1:2': 'Μ1' });
const b = bindOf(dec);
const names = (m: ReturnType<typeof otherMonthSheets>) => m.use.map((x) => [x.sheet.name, x.month]);

describe('month sheets with no year', () => {
  it('in January the filled January of last year is left alone and named', () => {
    for (const today of ['2027-01-02', '2027-01-31']) {
      const m = otherMonthSheets([oldJan, dec], b, today, '2026-12');
      expect(m.use).toEqual([]);
      expect(m.skipped).toEqual([{ name: 'ΙΑΝΟΥΑΡΙΟΣ', why: 'year', year: '2027' }]);
      expect(readSheetsText(['ΔΕΚΕΜΒΡΙΟΣ'], m.skipped, 0)).toContain('Το φύλλο ΙΑΝΟΥΑΡΙΟΣ έχει ήδη υπηρεσίες');
    }
  });

  it('an empty sheet made early is the coming month, and stays it once the app wrote into it', () => {
    expect(names(otherMonthSheets([emptyJan, dec], b, '2026-12-28', '2026-12'))).toEqual([['ΙΑΝΟΥΑΡΙΟΣ', '2027-01']]);
    const filled = monthSheet('ΙΑΝΟΥΑΡΙΟΣ', JAN, { '0:3': 'Θ1α' });
    const m = otherMonthSheets([filled, dec], b, '2027-01-02', '2026-12', ['2027-01-03|1']);
    expect(names(m)).toEqual([['ΙΑΝΟΥΑΡΙΟΣ', '2027-01']]);
  });

  it('an empty month of long ago is not taken for next year', () => {
    const aug = monthSheet('ΑΥΓΟΥΣΤΟΣ', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΑΥΓΟΥΣΤΟΥ');
    expect(otherMonthSheets([aug, dec], b, '2026-12-28', '2026-12')).toEqual({ use: [], skipped: [] });
  });

  it('the weekday headings tell the year', () => {
    const now = monthSheet('ΙΑΝΟΥΑΡΙΟΣ', JAN, { '0:3': 'Θ1α' }, 2027);
    const before = monthSheet('ΙΑΝΟΥΑΡΙΟΣ', JAN, { '0:3': 'Θ1α' }, 2026);
    expect(names(otherMonthSheets([now, dec], b, '2027-01-02', '2026-12'))).toEqual([['ΙΑΝΟΥΑΡΙΟΣ', '2027-01']]);
    expect(sheetMonth(before, bindOf(before), '2027-01-02')).toBe('2026-01');
    expect(otherMonthSheets([before, dec], b, '2027-01-02', '2026-12')).toEqual({ use: [], skipped: [] });
  });

  it('a year in a title or a name is believed', () => {
    const named = monthSheet('ΙΑΝΟΥΑΡΙΟΣ 2027', JAN, { '0:3': 'Θ1α' });
    expect(names(otherMonthSheets([named, dec], b, '2027-01-02', '2026-12'))).toEqual([['ΙΑΝΟΥΑΡΙΟΣ 2027', '2027-01']]);
  });

  it('a file of three sheets: the month the app saw a year ago is doubted also without a wrap', () => {
    const oct = monthSheet('ΟΚΤΩΒΡΙΟΣ', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΟΚΤΩΒΡΙΟΥ', { '0:3': 'Θ1α' });
    expect(lastYears(oct, bindOf(oct), '2027-10-05', '2027-09', ['2026-10-03|1'])).toBe(true);
    expect(lastYears(oct, bindOf(oct), '2026-10-05', '2026-09', [])).toBe(false);
  });

  it('from February on, a file that keeps last year’s later months is doubted too', () => {
    const feb = monthSheet('ΦΕΒΡΟΥΑΡΙΟΣ', 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΦΕΒΡΟΥΑΡΙΟΥ', { '0:3': 'Θ1α' });
    const jan = monthSheet('ΙΑΝΟΥΑΡΙΟΣ', JAN);
    const m = otherMonthSheets([feb, dec, jan], bindOf(jan), '2027-02-01', '2027-01');
    expect(m.skipped.map((x) => x.name)).toEqual(['ΦΕΒΡΟΥΑΡΙΟΣ']);
    expect(names(otherMonthSheets([feb, jan], bindOf(jan), '2027-02-01', '2027-01'))).toEqual([
      ['ΦΕΒΡΟΥΑΡΙΟΣ', '2027-02'],
    ]);
  });

  it('the write leaves last year’s sheet as it was and says so', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-year-'));
    const file = path.join(dir, 'Ελεγχος.xlsx');
    const wb = await Workbook.blank('ΔΕΚΕΜΒΡΙΟΣ');
    for (const sh of [dec, oldJan]) {
      const ws = sh.name === 'ΔΕΚΕΜΒΡΙΟΣ' ? await wb.sheet(sh.name) : await wb.addSheet(sh.name);
      for (const [r, row] of sh.rows.entries())
        for (const [c, v] of row.entries()) if (v != null) ws.set(colName(c + 1) + (r + 1), v as string | number, true);
    }
    fs.writeFileSync(file, await wb.save());
    const state: AppState = { ...s, guards: { '2027-01-03': { th1: 2 } } };
    const meta = { at: 'x', keys: [] } as unknown as SourceMeta;
    const [r] = await writeGroupMonths([{ kind: 'duties', b: { ...b, file }, meta }], state, '2027-01-02');
    if (!r.ok) throw new Error(r.error);
    expect(r.warn?.join(' ')).toContain('Το φύλλο ΙΑΝΟΥΑΡΙΟΣ έχει ήδη υπηρεσίες');
    const jan = (await readBook(file)).sheets.find((x) => x.name === 'ΙΑΝΟΥΑΡΙΟΣ')!;
    expect(jan.rows[3][C1 + 2] ?? null).toBeNull();
    expect(jan.rows[2][C1 + 2]).toBe('Θ1α');
  }, 20_000);
});
