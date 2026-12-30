// L2.3: the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ»: the pure rows (core/org/unitSum.ts) and one real book (main/excelUnitSum.ts).
import { describe, expect, it } from 'vitest';
import { unitSumStale, unitSumTable, unitSumWord, type UnitSumLine } from '../src/core/org';
import { fileNameOf } from '../src/shared/fileNames';
import { signMade } from '../src/main/exports';
import { unitSumBook } from '../src/main/excel';
import { Workbook } from '../src/main/xlsx';
import { capsOk, fakeState } from './fixtures';

const DAY = '2026-12-09';
const office = (id: string, name: string, level: 'company' | 'unit' = 'company') => ({ id, level, name });
const LINES: UnitSumLine[] = [
  {
    office: office('a', '1ος Λόχος'),
    row: { total: 50, apo: 6, kol: 2, avail: 42, guardsN: 8 },
    last: { at: '2026-12-09T08:00:00', file: 'a.gil' },
  },
  {
    office: office('b', '3ος Λόχος'),
    row: { total: 40, apo: 4, kol: 1, avail: 35, guardsN: 6 },
    last: { at: '2026-12-05T10:15:00', file: 'b.gil' },
  },
  { office: office('c', '2ος Λόχος'), row: null },
];

describe('the table of the paper', () => {
  it('names the first column by the level of the offices below', () => {
    expect(unitSumWord([{ level: 'company' }, { level: 'company' }])).toBe('ΛΟΧΟΣ');
    expect(unitSumWord([{ level: 'unit' }])).toBe('ΜΟΝΑΔΑ');
    expect(unitSumWord([{ level: 'unit' }, { level: 'company' }])).toBe('ΓΡΑΦΕΙΟ');
    expect(unitSumWord([])).toBe('ΓΡΑΦΕΙΟ');
  });
  it('has the title, the headings, the rows in the order given, and the total of the offices with numbers', () => {
    const t = unitSumTable(LINES, DAY);
    expect(t.title).toBe('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ ΤΗΣ 09/12/2026');
    expect(t.heads).toEqual([
      'Α/Α',
      'ΛΟΧΟΣ',
      'ΔΥΝΑΜΗ',
      'ΑΠΟΝΤΕΣ',
      'ΚΩΛΥΟΜΕΝΟΙ',
      'ΔΙΑΘΕΣΙΜΟΙ',
      'ΥΠΗΡΕΣΙΑ',
      'ΣΤΟΙΧΕΙΑ ΤΗΣ',
    ]);
    expect(t.rows[0].cells).toEqual([1, '1ος ΛΟΧΟΣ', 50, 6, 2, 42, 8, '09/12/2026']);
    expect(t.rows[1].cells.at(-1)).toBe('05/12/2026');
    expect(t.total).toEqual(['', 'ΣΥΝΟΛΟ', 90, 10, 3, 77, 14, '']);
  });
  it('says «ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ» for an office with no copy and leaves it out of the total', () => {
    const t = unitSumTable(LINES, DAY);
    expect(t.rows[2]).toEqual({ cells: [3, '2ος ΛΟΧΟΣ', 'ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ', '', '', '', '', ''], noData: true });
    expect(unitSumTable([LINES[2]], DAY).total).toBeNull();
  });
  it('keeps the lowercase ending of an ordinal and writes capitals', () => {
    const cells = unitSumTable(LINES, DAY).rows.flatMap((r) => r.cells.filter((v) => typeof v === 'string'));
    expect(cells).toContain('1ος ΛΟΧΟΣ');
    expect(cells.filter((v) => !capsOk(String(v)))).toEqual([]);
  });
  it('writes one sentence for each office whose numbers are of an older day', () => {
    expect(unitSumStale(LINES, DAY)).toEqual(['Για τον 3ο Λόχο τα νούμερα είναι της 05/12.']);
    expect(unitSumStale([{ ...LINES[1], office: office('u', 'Η Μονάδα Α', 'unit') }], DAY)).toEqual([
      'Για το γραφείο «Η Μονάδα Α» τα νούμερα είναι της 05/12.',
    ]);
  });
});

describe('the book', () => {
  it('has the title, the heading row, a row, the total and the signatures', async () => {
    const s = fakeState(6);
    const m = await unitSumBook(s, LINES, DAY);
    expect(m.name).toBe('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ 09-12-2026.xlsx');
    expect(m.name).toBe(fileNameOf(s.settings, 'unitSum', DAY));
    const signed = await signMade(m.data, s, 'unitSum', m.marks, [{ art: 'Ο', title: 'ΔΚΤΗΣ ΜΟΝΑΔΑΣ' }]);
    const wb = await Workbook.open(signed.data);
    expect(wb.sheetNames()).toEqual(['ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ']);
    const rows = await wb.values('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ', 14, 8);
    expect(rows[0][0]).toBe('ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ ΤΗΣ 09/12/2026');
    expect(rows[2]).toEqual([
      'Α/Α',
      'ΛΟΧΟΣ',
      'ΔΥΝΑΜΗ',
      'ΑΠΟΝΤΕΣ',
      'ΚΩΛΥΟΜΕΝΟΙ',
      'ΔΙΑΘΕΣΙΜΟΙ',
      'ΥΠΗΡΕΣΙΑ',
      'ΣΤΟΙΧΕΙΑ ΤΗΣ',
    ]);
    expect(rows[3].slice(0, 7)).toEqual([1, '1ος ΛΟΧΟΣ', 50, 6, 2, 42, 8]);
    expect(rows[5][2]).toBe('ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ');
    expect(rows[6].slice(1, 7)).toEqual(['ΣΥΝΟΛΟ', 90, 10, 3, 77, 14]);
    expect(rows.flat().some((v) => String(v ?? '').includes('ΔΚΤΗΣ ΜΟΝΑΔΑΣ'))).toBe(true);
  });
});
