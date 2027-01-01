// The made Excel of the θάλαμοι, read back: sheets, merged cells, page set-up, the picture, capitals and signatures.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { NO_DRAWING, LABEL_ROWS, roomsBook } from '../src/main/excelRooms';
import { signMade } from '../src/main/exports';
import { paperRooms, type RoomPaper } from '../src/core/rooms/paper';
import type { AppState } from '../src/core/model/state';
import { bigRoom, paperWorld } from './support/room-paper-world';
import { roomPlan, world } from './support/room-world';

const DAY = '2027-01-01';

/** The first 24 bytes of a PNG of `w` × `h`: enough for the size check. */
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

const job = (s: AppState, patch: Partial<RoomPaper>): RoomPaper => ({
  what: 'plan',
  rooms: paperRooms(s).map((r) => r.key),
  day: DAY,
  pics: (s.roomPlans ?? []).map((p) => ({ plan: p.id, png: png(2000, 1000) })),
  ...patch,
});

/** The file as the export makes it: the book, then the header and signatures. */
async function made(s: AppState, patch: Partial<RoomPaper> = {}) {
  const m = await roomsBook(s, job(s, patch));
  const g = await signMade(m.data, s, 'roomPlans', m.marks, m.signed ? undefined : [], undefined, DAY);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(g.data as never);
  return { made: m, wb, data: g.data };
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
const merges = (ws: ExcelJS.Worksheet): string[] => (ws.model as { merges?: string[] }).merges ?? [];
const isCaps = (t: string) => t === t.toLocaleUpperCase('el') || /^\d/.test(t);

describe('the κατόψεις', () => {
  const s = paperWorld();

  it('has one page for each θάλαμος with a κάτοψη, in capitals, with the signature', async () => {
    const { made: m, wb } = await made(s);
    expect(wb.worksheets).toHaveLength(2);
    for (const ws of wb.worksheets) {
      expect(ws.pageSetup).toMatchObject({ orientation: 'landscape', paperSize: 9, fitToPage: true, fitToHeight: 1 });
      const all = texts(ws);
      expect(all.filter((t) => !isCaps(t))).toEqual([]);
      expect(all.join('|')).toContain('Ο|ΘΑΛΑΜΑΡΧΗΣ');
      // the signature rows are added below the foot: a print area would cut them off the paper
      expect(ws.pageSetup.printArea).toBeFalsy();
      expect(all).toContain('ΠΑΡΑΣΚΕΥΗ 01/01/2027');
    }
    expect(texts(wb.worksheets[0])).toContain('ΚΑΤΟΨΗ ΘΑΛΑΜΟΥ 1');
    expect(texts(wb.worksheets[1])).toContain('ΚΑΤΟΨΗ ΘΑΛΑΜΟΥ 2');
    expect(m.warnings).toEqual([]);
  });

  it('puts the drawing inside the columns and rows left of the list, above the foot line', async () => {
    const { wb } = await made(s);
    const ws = wb.worksheets[0];
    const [image] = ws.getImages();
    const { tl, ext } = image.range as unknown as {
      tl: { nativeCol: number; nativeRow: number };
      ext: { width: number; height: number };
    };
    expect(tl.nativeCol).toBe(0);
    const colPx = (c: number) => (ws.getColumn(c).width ?? 9) * 7 + 5;
    expect(ext.width).toBeLessThanOrEqual(colPx(1) + 1);
    const foot = [...Array(ws.rowCount)]
      .map((_x, i) => i + 1)
      .find((r) => String(ws.getCell(r, 1).value).startsWith('ΚΡΕΒΑΤΙΑ'))!;
    let below = 0;
    for (let r = tl.nativeRow + 1; r < foot; r++) below += (ws.getRow(r).height ?? 15) / 0.75;
    expect(ext.height).toBeLessThanOrEqual(below + 1);
    expect(merges(ws).some((m) => m.startsWith('A' + foot + ':'))).toBe(true);
  });

  it('writes the names in the list, or empty cells on the blank paper', async () => {
    const full = texts((await made(s)).wb.worksheets[0]);
    expect(full.some((t) => t.startsWith('ΕΠΩΝΥΜΟ') || t.includes('.'))).toBe(true);
    expect(full).toEqual(expect.arrayContaining(['1Α', '1Κ', 'ΧΑΛΑΣΜΕΝΟ', 'ΚΡΑΤΗΜΕΝΟ: ΑΝΑΜΟΝΗ', 'Φ1, Φ2']));
    const blank = texts((await made(s, { names: false })).wb.worksheets[0]);
    expect(blank).toContain('ΚΡΕΒΑΤΙΑ 3 · ΦΟΡΙΑΜΟΙ 3');
    expect(blank).not.toContain('Φ1, Φ2');
  });

  it('gives the drawing alone with no list', async () => {
    const ws = (await made(s, { list: false })).wb.worksheets[0];
    expect(texts(ws)).not.toContain('ΚΡΕΒΑΤΙ');
    expect(ws.getImages()).toHaveLength(1);
  });

  it('warns and keeps the list when a drawing is missing', async () => {
    const m = await roomsBook(s, job(s, { pics: [] }));
    expect(m.warnings).toEqual([NO_DRAWING('Θάλαμος 1'), NO_DRAWING('Θάλαμος 2')]);
  });

  it('stops with no κάτοψη chosen', async () => {
    await expect(roomsBook(s, job(s, { rooms: ['r3'] }))).rejects.toThrow('Διάλεξε θάλαμο με κάτοψη.');
    await expect(roomsBook(world([1]), job(world([1]), {}))).rejects.toThrow('Διάλεξε');
  });

  it('keeps a θάλαμος of 40 on one page with every name', async () => {
    const big = bigRoom(40);
    const { wb } = await made(big);
    expect(wb.worksheets).toHaveLength(1);
    const codes = texts(wb.worksheets[0]).filter((t) => /^\d+[ΑΚ]$/.test(t));
    expect(codes).toHaveLength(40);
  });

  it('goes on to more pages for a very long list', async () => {
    const big = bigRoom(240);
    const { wb } = await made(big);
    expect(wb.worksheets.length).toBeGreaterThan(1);
    expect(texts(wb.worksheets[1]).join('|')).toContain('(ΣΥΝΕΧΕΙΑ)');
    const codes = wb.worksheets.flatMap((w) => texts(w).filter((t) => /^\d+[ΑΚ]$/.test(t)));
    expect(codes).toHaveLength(240);
  });

  it('has a sheet for each of 20 θαλάμους with different names', async () => {
    const plans = Array.from({ length: 20 }, (_x, i) => roomPlan('p' + i, i + 1, 2, 2));
    const many = world(Array(20).fill(1), { roomPlans: plans });
    const { wb } = await made(many);
    expect(wb.worksheets).toHaveLength(20);
    expect(new Set(wb.worksheets.map((w) => w.name)).size).toBe(20);
  });
});

describe('«Κάλυψη θαλάμων»', () => {
  it('has the table with the total and no signature', async () => {
    const { made: m, wb } = await made(paperWorld(), { what: 'cover' });
    expect(m.signed).toBe(false);
    const ws = wb.worksheets[0];
    const all = texts(ws);
    expect(all).toEqual(expect.arrayContaining(['ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ', 'ΣΥΝΟΛΟ', 'ΑΠΟΨΕ', 'ΘΑΛΑΜΟΣ 3', '67%']));
    expect(all).not.toContain('ΘΑΛΑΜΑΡΧΗΣ');
    expect(all.filter((t) => !isCaps(t))).toEqual([]);
    expect(ws.getImages()).toHaveLength(0);
  });
});

describe('«Καρτελάκια»', () => {
  it('has 3 across, no header, and a page break that never parts a label', async () => {
    const big = bigRoom(80);
    const { made: m, wb, data } = await made(big, { what: 'labels', beds: true, lockers: true, free: true });
    expect(m.marks).toEqual([]);
    const ws = wb.worksheets[0];
    expect(ws.pageSetup).toMatchObject({ orientation: 'portrait', fitToPage: false });
    expect(String(ws.getCell(1, 1).value)).toMatch(/· 1Α$/);
    expect(String(ws.getCell(1, 4).value ?? '')).toBe('');
    // the breaks are read from the file: ExcelJS does not load them back
    const xml = await (await JSZip.loadAsync(data)).file('xl/worksheets/sheet1.xml')!.async('string');
    const breaks = [...xml.matchAll(/<brk id="(\d+)"/g)].map((x) => +x[1]);
    expect(breaks).toEqual([LABEL_ROWS * 3, LABEL_ROWS * 6]);
    // a page of A4 portrait holds the rows of a page
    let height = 0;
    for (let r = 1; r <= LABEL_ROWS * 3; r++) height += ws.getRow(r).height ?? 15;
    expect(height * 0.94).toBeLessThan(842 - 0.7 * 72);
  });
  it('says so when there is nothing to cut', async () => {
    const { wb } = await made(paperWorld(), { what: 'labels', beds: false, lockers: false });
    expect(texts(wb.worksheets[0])).toEqual(['ΚΑΝΕΝΑ ΚΑΡΤΕΛΑΚΙ']);
  });
});
