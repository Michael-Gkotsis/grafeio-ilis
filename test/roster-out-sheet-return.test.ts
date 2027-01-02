// The sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ»: the row of a man who is back is emptied when it is surely his and untouched; a man who
// leaves again gets the new reason and day; text of the user stays. Made-up people only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { readBook, writeSource, type SourceMeta } from '../src/main/sources';
import { Workbook, colName } from '../src/main/xlsx';
import { linkedRoster } from './support/linked-roster';

const remarks = (t: ReturnType<typeof linkedRoster>) => t.outRows().map((r) => r[5]);
const gone = () => {
  const t = linkedRoster();
  t.write();
  t.leave(2, 'ΑΠΟΛΥΣΗ', '2026-12-01');
  t.write();
  return t;
};

describe('«ΕΚΤΟΣ ΔΥΝΑΜΗΣ» follows the strength', () => {
  it('a man who is back leaves the sheet, and the next write has nothing to do', () => {
    const t = gone();
    t.back(2);
    const p = t.write();
    expect(p.warn || []).toEqual([]);
    expect(t.outRows()).toEqual([]);
    const again = t.write();
    expect([again.sets, again.other || [], again.added]).toEqual([[], [], 0]);
  });

  it('a second departure says the new reason and day', () => {
    const t = gone();
    t.back(2);
    t.write();
    t.leave(2, 'ΜΕΤΑΘΕΣΗ', '2026-12-07');
    t.write();
    expect(remarks(t)).toEqual(['ΜΕΤΑΘΕΣΗ 07/12/2026']);
    // back and out again between two writes: the row is corrected in place
    t.back(2);
    t.leave(2, 'ΑΔΕΙΑ ΑΝΑΜΟΝΗΣ', '2026-12-08');
    t.write();
    expect(remarks(t)).toEqual(['ΑΔΕΙΑ ΑΝΑΜΟΝΗΣ 08/12/2026']);
    expect(t.write().other || []).toEqual([]);
  });

  it('a remark or a cell the user wrote keeps the row, and the warning names it', () => {
    const t = gone();
    t.out.rows[1][5] = 'Θα περάσει από το γραφείο';
    t.leave(2, 'ΜΕΤΑΘΕΣΗ', '2026-12-07');
    t.write();
    expect(remarks(t)).toEqual(['Θα περάσει από το γραφείο']);
    t.back(2);
    const p = t.write();
    expect(t.outRows()).toHaveLength(1);
    expect(p.warn?.join(' ')).toContain('ΕΚΤΟΣ ΔΥΝΑΜΗΣ');
  });

  it('a hand row of a man the app never took out is left alone', () => {
    const t = linkedRoster();
    t.write();
    const man = t.main.rows[4];
    t.out.rows.push([man[1], man[3], man[4], man[5], man[6], 'ΠΑΛΙΟ']);
    expect(t.write().other || []).toEqual([]);
  });

  it('a man who came back before the app kept marks is cleared by ΑΣΜ and gets his main row', () => {
    const t = linkedRoster();
    t.write();
    const name = t.main.rows[4][3] as string;
    const man = t.main.rows[4];
    // as an old version left it: on the other sheet, gone from the main one, no mark
    t.out.rows.push([man[1], man[3], man[4], man[5], man[6], 'ΑΠΟΛΥΣΗ 01/12/2026']);
    t.deleteByHand(name);
    t.leave(2, 'ΑΠΟΛΥΣΗ', '2026-12-01');
    t.back(2);
    t.write();
    expect(t.outRows()).toEqual([]);
    expect(t.mainNames().filter((n) => n === name)).toHaveLength(1);
  });
});

describe('on the file itself', () => {
  it('the row of a man who is back is emptied, his main row returns, and a second write changes nothing', async () => {
    const t = linkedRoster();
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gi-out-')), 'Δ.xlsx');
    const wb = await Workbook.blank(t.main.name);
    for (const sh of [t.main, t.out]) {
      const ws = sh === t.main ? await wb.sheet(sh.name) : await wb.addSheet(sh.name);
      for (const [r, row] of sh.rows.entries())
        for (const [c, v] of row.entries()) if (v != null) ws.set(colName(c + 1) + (r + 1), v as string | number, true);
    }
    fs.writeFileSync(file, await wb.save());
    let meta = { at: 'x', keys: [], mtime: 0, size: 0 } as unknown as SourceMeta;
    const write = async () => {
      const w = await writeSource('people', { ...t.bind, file }, t.state(), meta, '2026-12-08');
      if (!w.ok) throw new Error(w.error);
      meta = { ...meta, ...w.meta } as SourceMeta;
      return w;
    };
    const name = t.main.rows[4][3] as string;
    const rows = async (sheet: string) =>
      (await readBook(file)).sheets.find((x) => x.name === sheet)!.rows.flatMap((r) => (r?.includes(name) ? [r] : []));
    await write();
    t.leave(2, 'ΑΠΟΛΥΣΗ', '2026-12-01');
    await write();
    expect(await rows(t.out.name)).toHaveLength(1);
    t.back(2);
    await write();
    expect(await rows(t.out.name)).toEqual([]);
    expect(await rows(t.main.name)).toHaveLength(1);
    const again = await write();
    expect(again.ok && again.unchanged).toBe(true);
  }, 20_000);
});
