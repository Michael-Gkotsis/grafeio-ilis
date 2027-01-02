// The made Excel of the camp, read back: capitals, page set-up, the names of each choice and the missing picture.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { campBook } from '../src/main/excelCamp';
import { signMade } from '../src/main/exports';
import type { CampPaper, CampShow } from '../src/core/camp/paper';
import { busyPlan, DAY, NAMES, place, plan, state, svc } from './support/camp-paper-world';

function png(w: number, h: number): string {
  const b = Buffer.alloc(33);
  b.writeUInt32BE(0x89504e47, 0);
  b.writeUInt32BE(0x0d0a1a0a, 4);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12);
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b.toString('base64');
}

const camp = [
  plan(
    [place('1', [svc('th', ['th1'])]), place('2', [svc('th', ['th1']), { t: 'cadre', id: 'aydm', name: 'ΑΥΔΜ' }])],
    'a',
    'Κεντρικό',
  ),
  plan([place('3', [])], 'b', 'Αποθήκες'),
];
const job = (show: CampShow, x: Partial<CampPaper> = {}): CampPaper => ({
  plans: ['a'],
  day: DAY,
  show,
  pics: [{ plan: 'a', png: png(2000, 900) }],
  ...x,
});

async function made(paper: CampPaper, plans = camp) {
  const m = await campBook(state(), paper, plans);
  const g = await signMade(m.data, state(), 'campPlan', m.marks, undefined, undefined, DAY);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(g.data as never);
  return { made: m, wb };
}
const texts = (ws: ExcelJS.Worksheet): string[] => {
  const out: string[] = [];
  ws.eachRow((row) =>
    row.eachCell((cell) => {
      if (cell.value !== null && !(cell.isMerged && cell.master.address !== cell.address)) out.push(String(cell.value));
    }),
  );
  return out;
};
const isCaps = (t: string) => t.replace(/(\d)[α-ω]+/g, '$1') === t.replace(/(\d)[α-ω]+/g, '$1').toLocaleUpperCase('el');
const all = (wb: ExcelJS.Workbook) => wb.worksheets.flatMap(texts);

describe('the book', () => {
  it('is a landscape A4 page in capitals, with the picture, the table and the signatures', async () => {
    const { made: m, wb } = await made(job('names'));
    expect(wb.worksheets).toHaveLength(1);
    const ws = wb.worksheets[0]!;
    expect(ws.name).toBe('ΣΧΕΔΙΟ');
    expect(ws.pageSetup).toMatchObject({ orientation: 'landscape', paperSize: 9, fitToPage: true, fitToHeight: 1 });
    expect(all(wb).filter((t) => !isCaps(t))).toEqual([]);
    for (const t of ['ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ: ΚΕΝΤΡΙΚΟ', 'ΘΕΣΗ', '04/01/2027']) expect(all(wb).join('|')).toContain(t);
    expect(all(wb).join('|')).toContain('ΑΛΦΑΣ');
    expect(all(wb).join('|')).toContain('ΔΚΤΗΣ ΙΛΗΣ');
    expect(ws.getImages()).toHaveLength(1);
    expect(m.name).toBe('ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ 04-01-2027.xlsx');
    expect(m.warnings).toEqual([]);
  });

  it('has no name at all without names or without places', async () => {
    for (const show of ['places', 'plain'] as const) {
      const { wb } = await made(job(show));
      const text = all(wb).join('|');
      for (const n of [...NAMES, 'ΗΤΑΛΟΣ', 'Ηταλος'])
        expect(text.toLocaleUpperCase('el')).not.toContain(n.toLocaleUpperCase('el'));
      expect(text).toContain(show === 'plain' ? 'ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ' : 'ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ');
    }
  });

  it('gives one page for each sketch and warns when a picture is missing', async () => {
    const { made: m, wb } = await made(job('places', { plans: ['a', 'b'] }));
    expect(wb.worksheets.map((w) => w.name)).toEqual(['ΣΧΕΔΙΟ', 'ΣΧΕΔΙΟ 2']);
    expect(m.warnings).toEqual(['Αποθήκες: το σχέδιο δεν μπήκε στο χαρτί.']);
  });

  it('continues a long table on a second page with its head', async () => {
    const p = { ...busyPlan(30), id: 'a' };
    const { wb } = await made(job('names'), [p]);
    expect(wb.worksheets.length).toBeGreaterThan(1);
    const second = texts(wb.worksheets[1]!);
    expect(second.join('|')).toContain('(ΣΥΝΕΧΕΙΑ)');
    expect(second).toContain('ΘΕΣΗ');
    expect(wb.worksheets[1]!.getImages()).toHaveLength(0);
  });

  it('refuses a job with no sketch', async () => {
    await expect(campBook(state(), job('names', { plans: ['x'] }), camp)).rejects.toThrow('Διάλεξε');
  });
});
