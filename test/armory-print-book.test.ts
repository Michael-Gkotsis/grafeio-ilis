// The made Excel of the weapons room, read back: sheets, page set-up, the table, the picture, capitals and signatures.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { armoryBook } from '../src/main/excelArmory';
import { NO_DRAWING } from '../src/main/excelRooms';
import { signMade } from '../src/main/exports';
import { previewOf } from '../src/main/features/print/formPreview';
import type { WeaponPaper } from '../src/core/armory/paper';
import type { AppState } from '../src/core/model/state';
import { armoryWorld, rack, room } from './support/armory-paper-world';

const DAY = '2027-01-01';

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

const plans = () => [room([rack('a', 'Α'), rack('g', 'Γ', { k: 'stand2', sides: 2, per: 30 })])];
const world = () => armoryWorld(plans(), 61, (i) => (i < 30 ? ['Α', i + 1] : i < 60 ? ['Γ', i - 29] : null));

async function made(s: AppState, paper: WeaponPaper) {
  const m = await armoryBook(s, paper);
  const g = await signMade(m.data, s, 'weaponPlans', m.marks, undefined, undefined, DAY);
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

describe('the drawing', () => {
  const job: WeaponPaper = { what: 'room', keys: ['w1'], day: DAY, pics: [{ plan: 'w1', png: png(2000, 1000) }] };

  it('is one landscape page with the picture, the table, the unit and the signatures', async () => {
    const { made: m, wb } = await made(world(), job);
    expect(wb.worksheets).toHaveLength(1);
    const ws = wb.worksheets[0]!;
    expect(ws.pageSetup).toMatchObject({ orientation: 'landscape', paperSize: 9, fitToPage: true, fitToHeight: 1 });
    const all = texts(ws);
    expect(all.filter((t) => !isCaps(t))).toEqual([]);
    for (const t of ['ΟΠΛΑΠΟΘΗΚΗ', 'ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ', '01/01/2027', 'ΚΕΝΕΣ', 'ΔΙΠΛΟΣ Γ', 'ΣΥΝΟΛΟ'])
      expect(all).toContain(t);
    expect(all.join('|')).toContain('Ο|ΟΠΛΟΝΟΜΟΣ');
    expect(ws.getImages()).toHaveLength(1);
    expect(m.name).toBe('ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ 01-01-2027.xlsx');
    expect(m.warnings).toEqual(['1 όπλο δεν έχει θέση στην κάτοψη και δεν είναι στο χαρτί.']);
  });

  it('names the room when there are two, and says when the picture is missing', async () => {
    const s = world();
    s.weaponPlans = [...plans(), room([rack('b', 'Β')], { id: 'w2', name: 'Κλουβί Β' })];
    const { made: m, wb } = await made(s, { what: 'room', keys: ['w2', 'w1'], day: DAY });
    expect(texts(wb.worksheets[0]!)).toContain('ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ: ΟΠΛΑΠΟΘΗΚΗ');
    expect(texts(wb.worksheets[1]!)).toContain('ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ: ΚΛΟΥΒΙ Β');
    expect(m.warnings.slice(0, 2)).toEqual([NO_DRAWING('Οπλαποθήκη'), NO_DRAWING('Κλουβί Β')]);
  });
});

describe('the lists of the racks', () => {
  it('gives one portrait sheet for each page, each with head and signatures', async () => {
    const { made: m, wb } = await made(world(), { what: 'rack', keys: ['w1|g', 'w1|a'], day: DAY });
    expect(wb.worksheets.map((w) => w.name)).toEqual(['ΟΠΛΟΒΑΣΤΟΣ Α', 'ΔΙΠΛΟΣ Γ', 'ΔΙΠΛΟΣ Γ 2']);
    for (const ws of wb.worksheets) {
      expect(ws.pageSetup).toMatchObject({ orientation: 'portrait', fitToPage: true, fitToHeight: 1 });
      const all = texts(ws);
      expect(all.filter((t) => !isCaps(t))).toEqual([]);
      expect(all).toContain('ΟΝΟΜΑΤΕΠΩΝΥΜΟ');
      expect(all.join('|')).toContain('Ο|ΟΠΛΟΝΟΜΟΣ');
    }
    expect(texts(wb.worksheets[2]!)).toContain('ΔΙΠΛΟΣ Γ (31–60)');
    expect(m.name).toBe('ΟΠΛΟΒΑΣΤΟΙ 01-01-2027.xlsx');
  });
  it('prints every sheet of a large job, also when an older choice of sheets is saved', async () => {
    const s = world();
    const letters = ['Α', 'Β', 'Δ', 'Ε', 'Ζ', 'Η'];
    s.weaponPlans = [room(letters.map((l, i) => rack('r' + i, l)))];
    const m = await armoryBook(s, { what: 'rack', keys: letters.map((_l, i) => 'w1|r' + i), day: DAY });
    for (const saved of [undefined, { sheets: ['ΟΠΛΟΒΑΣΤΟΣ Β'] }])
      expect((await previewOf(m, saved, undefined, 'ΟΠΛΟΒΑΣΤΟΙ')).sheets).toHaveLength(6);
  });
  it('names the file after one rack and refuses an empty choice', async () => {
    expect((await armoryBook(world(), { what: 'rack', keys: ['w1|a'], day: DAY })).name).toBe(
      'ΟΠΛΟΒΑΣΤΟΣ Α 01-01-2027.xlsx',
    );
    await expect(armoryBook(world(), { what: 'rack', keys: [], day: DAY })).rejects.toThrow('Διάλεξε');
    await expect(armoryBook(world(), { what: 'room', keys: ['x'], day: DAY })).rejects.toThrow('Διάλεξε');
  });
});
