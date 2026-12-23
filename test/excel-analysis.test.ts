// L25.5: the Excel of a ready analysis: one sheet per part, CAPITALS, dd/mm/yyyy, a picture only when a PNG comes.
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { analysisBook, analysisFileName, pngSize, sheetNames } from '../src/main/excelAnalysis';
import { fakeState } from './fixtures';

// a valid 1x1 PNG
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const DAY = '2026-12-15';
const parts = [
  {
    title: 'Στρατιώτες ανά βαθμό',
    heads: ['Βαθμός', 'Τιμή'],
    rows: [
      ['Στρ', 5],
      ['Δεκ', 2],
    ],
    total: ['Σύνολο', 7],
    png: PNG,
  },
  { title: 'Στρατιώτες ανά βαθμό', heads: ['Αριθμός', 'Τιμή'], rows: [['Όλοι', 3]], span: '01/10/2026 – 31/12/2026' },
];
const load = async (data: Buffer) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as unknown as ArrayBuffer);
  return wb;
};

describe('analysisBook', () => {
  it('has one sheet per part, capitals, the date and a picture only with a PNG', async () => {
    const made = await analysisBook('Δύναμη και 3ος Λόχος', parts, DAY, fakeState(8));
    expect(made.name).toBe('ΑΝΑΛΥΣΗ ΔΥΝΑΜΗ ΚΑΙ 3ος ΛΟΧΟΣ 15-12-2026.xlsx');
    const wb = await load(made.data);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['ΣΤΡΑΤΙΩΤΕΣ ΑΝΑ ΒΑΘΜΟ', 'ΣΤΡΑΤΙΩΤΕΣ ΑΝΑ ΒΑΘΜΟ (2)']);
    const [a, b] = wb.worksheets;
    expect(a.getCell(1, 1).value).toBe('ΔΥΝΑΜΗ ΚΑΙ 3ος ΛΟΧΟΣ');
    expect(String(a.getCell(2, 1).value)).toContain('15/12/2026');
    expect(a.getCell(3, 1).value).toBe('ΒΑΘΜΟΣ');
    expect(a.getCell(4, 1).value).toBe('ΣΤΡ');
    expect(a.getCell(4, 2).value).toBe(5);
    expect(a.getCell(6, 1).value).toBe('ΣΥΝΟΛΟ');
    expect(a.getCell(6, 2).value).toBe(7);
    expect(b.getCell(2, 1).value).toBe('ΣΤΡΑΤΙΩΤΕΣ ΑΝΑ ΒΑΘΜΟ · 01/10/2026 – 31/12/2026');
    expect(a.getImages()).toHaveLength(1);
    expect(b.getImages()).toHaveLength(0);
    // the cells under the picture are used, so the print window keeps them and draws it
    expect(a.getCell(8, 1).isMerged).toBe(true);
    expect(a.getCell(8, 1).value).toBe(' ');
    expect(b.getCell(8, 1).isMerged).toBe(false);
  });
  it('starts a new page before a picture that the end of the page would cut', async () => {
    // a PNG header of 640 x `h`; the table has `n` rows
    const breaksOf = async (n: number, h: number) => {
      const b = Buffer.from(PNG, 'base64');
      b.writeUInt32BE(640, 16);
      b.writeUInt32BE(h, 20);
      const rows = Array.from({ length: n }, (_, i) => ['Θ' + i, i]);
      const made = await analysisBook('Θάλαμοι', [{ ...parts[0], rows, png: b.toString('base64') }], DAY, fakeState(8));
      const xml = await (await JSZip.loadAsync(made.data)).file('xl/worksheets/sheet1.xml')!.async('string');
      return [...xml.matchAll(/<brk\b[^>]*\bid="(\d+)"/g)].map((m) => Number(m[1]));
    };
    expect(await breaksOf(4, 200)).toEqual([]);
    // 3 rows of heading, 30 rows, the total and an empty row, then the picture
    expect(await breaksOf(30, 200)).toEqual([35]);
    // the table goes on to a second page, where the picture has room
    expect(await breaksOf(40, 200)).toEqual([]);
    // taller than a page: it starts a page and gets smaller
    expect(await breaksOf(4, 1400)).toEqual([9]);
  });
  it('knows the size of a PNG and makes unique sheet names', () => {
    expect(pngSize(PNG)).toEqual({ w: 1, h: 1 });
    expect(pngSize('AAAA')).toBeNull();
    expect(sheetNames(['α', 'α']).length).toBe(2);
    expect(analysisFileName('Α/Β', DAY)).toBe('ΑΝΑΛΥΣΗ Α-Β 15-12-2026.xlsx');
  });
});
