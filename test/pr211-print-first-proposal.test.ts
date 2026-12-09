// PR 2.11 (P-066 P-103 P-138 P-149 P-084 P-100b): the print window starts with a page the user can read.
// The first proposal = the page set-up of the file when the letters stay 7 pt or more, else the fewest pages with
// letters of 7 pt or more; one proposal covers every sheet (a sheet per room); the signature never goes alone.
import { describe, expect, it } from 'vitest';
import { openBook, PRINT_DEFAULT, READABLE_PT, proposeFor, renderOpen, type PrintOpts } from '../src/main/print';
import { Workbook } from '../src/main/xlsx';

/** A book with `sheets` sheets of `rows` rows and `cols` columns; `fit` = the file has its own page setup. */
async function book(o: { sheets?: number; rows: number; cols: number; fit?: 'portrait' | 'landscape' }) {
  const wb = await Workbook.blank('Φ1');
  for (let s = 0; s < (o.sheets ?? 1); s++) {
    const ws = s === 0 ? await wb.sheet(0) : await wb.addSheet('Φ' + (s + 1));
    for (let r = 1; r <= o.rows; r++)
      for (let c = 1; c <= o.cols; c++) ws.set(String.fromCharCode(64 + c) + r, 'ΚΕΙΜΕΝΟ ' + r + '-' + c);
    if (o.fit) ws.setPrintFit(o.fit === 'landscape');
  }
  return openBook(await wb.save());
}
const ptOf = async (b: Awaited<ReturnType<typeof book>>, o: PrintOpts, sheets?: string[]) =>
  (await renderOpen(b, { file: 'x.xlsx', sheets, layout: o })).sheets.map((s) => ({
    pt: s.pt,
    pages: s.pages,
    land: s.landscape,
  }));

describe('PR 2.11: the first proposal of the print window', () => {
  it('a long list with no page set-up: the fewest pages with letters of 7 pt or more, never 2,5 pt on one page', async () => {
    const b = await book({ rows: 180, cols: 6 });
    const before = await ptOf(b, PRINT_DEFAULT);
    expect(before[0].pt).toBeLessThan(6); // the old start: one page, tiny letters
    const o = await proposeFor(b, undefined, PRINT_DEFAULT);
    const after = await ptOf(b, o);
    expect(after[0].pt).toBeGreaterThanOrEqual(READABLE_PT - 0.05);
    expect(after[0].pages).toBeGreaterThan(1);
    // fewest: one page less would give letters under 7 pt
    if (typeof o.pages === 'number' && o.pages > 1)
      expect((await ptOf(b, { ...o, pages: o.pages - 1 }))[0].pt).toBeLessThan(READABLE_PT);
  });

  it('a short list stays on one page with big letters', async () => {
    const b = await book({ rows: 20, cols: 4 });
    const o = await proposeFor(b, undefined, PRINT_DEFAULT);
    expect(o.pages).toBe(1);
    expect((await ptOf(b, o))[0].pages).toBe(1);
  });

  it('the file has its own page set-up (orientation, paper): the window starts with it when the letters read', async () => {
    const b = await book({ rows: 30, cols: 6, fit: 'landscape' });
    const o = await proposeFor(b, undefined, PRINT_DEFAULT);
    expect(o.or).toBe('l');
    expect(o.paper).toBe('A4');
    const p = await book({ rows: 30, cols: 6, fit: 'portrait' });
    expect((await proposeFor(p, undefined, PRINT_DEFAULT)).or).toBe('p');
  });

  it('the file set-up would give letters under 7 pt: the readable start wins (P-103: a big month grid)', async () => {
    const b = await book({ rows: 190, cols: 12, fit: 'landscape' });
    const o = await proposeFor(b, undefined, PRINT_DEFAULT);
    const after = await ptOf(b, o);
    expect(after[0].pt).toBeGreaterThanOrEqual(READABLE_PT - 0.05);
  });

  it('a file with a sheet per room: every sheet gets its own page(s), not 26 pages in landscape (P-138)', async () => {
    const b = await book({ sheets: 10, rows: 18, cols: 5 });
    const names = Array.from({ length: 10 }, (_, i) => 'Φ' + (i + 1));
    const o = await proposeFor(b, names, PRINT_DEFAULT);
    expect(o.pages).toBe(1);
    const sheets = await ptOf(b, o, names);
    expect(sheets).toHaveLength(10);
    expect(sheets.every((s) => s.pages === 1)).toBe(true);
    expect(sheets.every((s) => !s.land)).toBe(true);
  });

  it('the special starts of a form stay: sides, page numbers and margins of printDefaults', async () => {
    const b = await book({ rows: 20, cols: 4, fit: 'portrait' });
    const base: PrintOpts = { ...PRINT_DEFAULT, side: 'back', m: 'narrow', sp: 'center', pno: false };
    const o = await proposeFor(b, undefined, base);
    expect(o).toMatchObject({ side: 'back', m: 'narrow', sp: 'center', pno: false });
  });
});
