// PR 2.12 (Michael 8/12; P-204, P-060, P-089, P-085 a): text fits in the cells of the papers.
//   P-204 «Κενός πίνακας»: the unit lines moved to the top right take the width of their text, no overlap.
//   P-060 Ημερήσια Διαταγή (print): each part of the designed header gets the width of its text.
//   P-089 Ημερήσια Διαταγή (Word): the header table has widths by content, not three equal columns.
//   P-085 a: the unit's exit form keeps the letter size of its form (a long name wraps, the row grows).
// P-059 (lists of the app's duty form) does not reproduce on the current code: the columns widen (see the last test).
// Only made-up forms and names.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { Workbook } from '../src/main/xlsx';
import { buildTemplate, fillReport } from '../src/main/reports';
import { fillFroura, fillOuts } from '../src/main/exports';
import { makeHdDocx } from '../src/main/hdDocxHead';
import { textPx } from '../src/main/textfit';
import { layoutHead, zonesOf } from '../src/core/forms/headLayout';
import type { DocHead } from '../src/core/model/docHead';
import { apply, type Ctx } from '../src/shared/commands';
import { forBuild, rowsOf, withBuilt, type BuildOpts, type Report } from '../src/shared/reports';
import { draftMap } from '../src/main/cellMapModel';
import { mapModelOf } from '../src/main/cellMapModel';
import { tplHash } from '../src/main/shared/forms/cellFill';
import type { CellMap } from '../src/core/excel-in/cellMap';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { fakeState } from './fixtures';
import os from 'os';

const D = '2026-10-19';
const clock = { today: D, now: 12 * 60 };

// ---------- P-204
const rep = (): Report => ({
  id: 'r1',
  name: 'Κενό',
  tpl: 't1',
  kind: 'blank',
  sheet: '',
  head: 1,
  cols: [],
  cells: [],
  pick: { from: 'all', mode: 'all', n: 3 },
  sort: 'pick',
  day: 'today',
  out: 'file',
});
const cols = [
  { f: 'col', h: 'Ημερομηνία', w: 'narrow' as const },
  { f: 'col', h: 'Ώρα', w: 'narrow' as const },
  { f: 'aa', h: 'Α/Α', w: 'narrow' as const },
  { f: 'col', h: 'Όνομα', w: 'auto' as const },
  { f: 'col', h: 'ΥΠΟΓΡΑΦΗ', w: 'narrow' as const },
];
async function blankBook(unit: string[], extra: Partial<AppState['settings']> = {}) {
  const s = fakeState(40);
  s.settings = { ...s.settings, unit, ...extra } as AppState['settings'];
  const o = {
    title: 'ΒΙΒΛΙΟ',
    head: true,
    date: true,
    sig: 'list',
    land: false,
    sz: 12,
    fill: 'gray',
    cols,
    grid: [
      ['a', 'b'],
      ['', ''],
    ],
    nrows: 3,
  } as unknown as BuildOpts;
  const r0 = rep();
  const bo = forBuild(o, r0);
  const b = await buildTemplate(bo, r0.kind);
  const r = withBuilt(r0, b, bo);
  const out = await fillReport(
    b.data,
    s,
    r,
    rowsOf(s, r, D).map((p) => p.id),
    D,
    { clock },
  );
  return Workbook.open(out.data).then((wb) => wb.sheet(0));
}
const UNIT = ['ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ ΤΕΘΩΡΑΚΙΣΜΕΝΩΝ', '2η ΕΠΙΛΑΡΧΙΑ ΝΕΟΣΥΛΛΕΚΤΩΝ', '4η ΙΛΗ'];

describe('P-204 «Κενός πίνακας»: the unit lines at the top right', () => {
  it('each line is one merge over the columns it needs, wide enough for its text, left of nothing else', async () => {
    const ws = await blankBook(UNIT);
    const merges = ws.merges().filter((m) => m.r1 <= 3 && m.r1 === m.r2 && m.c2 === 5);
    expect(merges.map((m) => m.r1)).toEqual([1, 2, 3]);
    for (const m of merges) {
      const text = String(ws.get('ABCDE'[m.c1 - 1] + m.r1) ?? '');
      expect(text.length).toBeGreaterThan(0);
      const px = Array.from({ length: m.c2 - m.c1 + 1 }, (_, i) => Math.trunc(ws.colWidth(m.c1 + i) * 7)).reduce(
        (a, b) => a + b,
        0,
      );
      expect(px).toBeGreaterThanOrEqual(textPx(text, { name: 'Arial', sz: 10, b: true }));
    }
    // all three lines start in the same column; the date stays on the left and does not touch them
    expect(new Set(merges.map((m) => m.c1)).size).toBe(1);
    const date = ws.merges().find((m) => m.r1 === 1 && m.c1 === 1)!;
    expect(date.c2).toBeLessThan(merges[0].c1);
    expect(ws.get('E1')).toBeNull();
  });
  it('a short unit line that fits the last column stays in it', async () => {
    const ws = await blankBook(['4η ΙΛΗ', '', '']);
    expect(ws.merges().filter((m) => m.r1 === 1 && m.c2 === 5 && m.c1 < 5)).toHaveLength(0);
    expect(ws.get('E1')).toBe('4η ΙΛΗ');
  });
});

// ---------- P-060 and P-089
const HEAD: DocHead = {
  id: 'h1',
  name: 'Δοκιμή',
  z: [
    [{ k: 'text', t: 'α' }],
    [
      { k: 'text', t: 'ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ ΤΕΘΩΡΑΚΙΣΜΕΝΩΝ' },
      { k: 'text', t: '2η ΕΠΙΛΑΡΧΙΑ ΝΕΟΣΥΛΛΕΚΤΩΝ' },
    ],
    [{ k: 'date' }],
  ],
};
const ptw = (t: string, sz: number, b: boolean) => textPx(t, { name: 'Arial', sz, b });
describe('P-060 Ημερήσια Διαταγή print: widths of the header parts', () => {
  // A..F: the middle of the sheet falls into column C, 3 characters wide (the case of the sim)
  const colPx = [60, 200, 21, 80, 60, 160];
  const mid = (z: [number, number][]) => colPx.slice(z[1][0] - 1, z[1][1]).reduce((a, b) => a + b, 0);
  it('without `fit` the cuts stay as they were (every other paper)', () => {
    expect(zonesOf(colPx, [true, true, true])).toEqual(zonesOf(colPx, [true, true, true], undefined));
  });
  it('with a need the middle box grows to its text when the columns allow it', () => {
    const before = zonesOf(colPx, [true, true, true]);
    const after = zonesOf(colPx, [true, true, true], [10, 330, 100]);
    expect(mid(before)).toBeLessThan(330);
    expect(mid(after)).toBeGreaterThanOrEqual(330);
    expect(after[0][1]).toBeGreaterThanOrEqual(1);
    expect(after[2][0]).toBeLessThanOrEqual(6);
  });
  it('layoutHead with `fit`: the longest line of the middle box is one cell that fits it', () => {
    const lay = layoutHead({
      head: HEAD,
      colPx,
      hdrSz: 10,
      dateText: 'ΑΥΛΩΝΑΣ, 19 ΟΚΤ 26',
      img: () => null,
      textPx: ptw,
      fit: true,
    });
    const cell = lay.cells.find((c) => c.zone === 1 && c.item?.t.startsWith('ΚΕΝΤΡΟ'))!;
    const w = colPx.slice(cell.c1 - 1, cell.c2).reduce((a, b) => a + b, 0);
    expect(cell.over).toBeUndefined();
    expect(w).toBeGreaterThanOrEqual(ptw('ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ ΤΕΘΩΡΑΚΙΣΜΕΝΩΝ', 10, false));
    const plain = layoutHead({
      head: HEAD,
      colPx,
      hdrSz: 10,
      dateText: 'ΑΥΛΩΝΑΣ, 19 ΟΚΤ 26',
      img: () => null,
      textPx: ptw,
    });
    expect(plain.cells.find((c) => c.zone === 1 && c.item?.t.startsWith('ΚΕΝΤΡΟ'))!.over).toBe(true); // the old result
  });
});

describe('P-089 Ημερήσια Διαταγή Word: header widths by content', () => {
  it('the three boxes follow their text, and add up to the page width', async () => {
    const s = fakeState(20);
    const buf = await makeHdDocx(null, { ΚΕΦΑΛΙΔΑ: 'x', ΜΟΝΑΔΑ: 'x' } as Record<string, string>, HEAD, {
      dateText: 'ΑΥΛΩΝΑΣ, 19 ΟΚΤ 26',
      font: 'Arial',
      sz: 12,
    });
    void s;
    const xml = await (await JSZip.loadAsync(buf)).file('word/document.xml')!.async('string');
    const grid = [
      ...xml.slice(xml.indexOf('<w:tbl>'), xml.indexOf('</w:tbl>')).matchAll(/<w:gridCol w:w="(\d+)"/g),
    ].map((m) => Number(m[1]));
    expect(grid).toHaveLength(3);
    expect(grid[1]).toBeGreaterThan(grid[0]);
    expect(grid[1]).toBeGreaterThan(grid[2]);
    expect(Math.abs(grid[0] - grid[1])).toBeGreaterThan(300); // not three equal columns
    const need = Math.round(
      (textPx('ΚΕΝΤΡΟ ΕΚΠΑΙΔΕΥΣΗΣ ΤΕΘΩΡΑΚΙΣΜΕΝΩΝ', { name: 'Arial', sz: 12, b: false }) + 8) * 15,
    );
    expect(grid[1]).toBeGreaterThanOrEqual(need); // the page text is wide enough here: the longest line is on one line
  });
});

// ---------- P-085 a
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr212-'));
const st = (pid: number, type: Status['type']): Status => ({ id: 's' + pid, pid, type, from: D, to: D }) as Status;
async function unitOuts(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('ΕΞΟΔΟΥΧΟΙ');
  ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ ΤΗΣ 01/01/2026';
  ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΘΑΛΑΜΟΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'].forEach((t, j) => {
    ws.getCell(3, 1 + j).value = t;
  });
  const thin = { style: 'thin' as const };
  for (let r = 4; r <= 8; r++)
    for (let c = 1; c <= 6; c++) {
      const x = ws.getCell(r, c);
      x.border = { top: thin, left: thin, right: thin, bottom: thin };
      x.font = { name: 'Arial', size: 10 };
    }
  ws.pageSetup.printArea = 'A1:F10';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
async function sizesOf(data: Buffer | Uint8Array): Promise<number[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as unknown as ArrayBuffer);
  const ws = wb.getWorksheet('ΕΞΟΔΟΥΧΟΙ')!;
  return [4, 5, 6, 7, 8].flatMap((r) => [3, 4].map((c) => Number(ws.getCell(r, c).font?.size ?? 0)));
}
describe('P-085 a: the unit exit form keeps its letter size', () => {
  it('names of 5 men in the cells of the map are still 10 pt, and the long names wrapped', async () => {
    const buf = await unitOuts();
    const file = path.join(tmpDir, 'exod.xlsx');
    fs.writeFileSync(file, buf);
    const s0 = { ...fakeState(40), statuses: [4, 9, 12, 15, 17].map((p) => st(p, 'OUT')) } as AppState;
    s0.people = s0.people.map((p) =>
      p.id === 4 ? { ...p, last: 'ΧΑΤΖΗΓΕΩΡΓΙΟΥΠΟΛΙΤΗΣ', first: 'ΑΘΑΝΑΣΙΟΣ-ΠΑΝΑΓΙΩΤΗΣ' } : p,
    ) as AppState['people'];
    const main = (await mapModelOf(file, s0, 'sven', undefined, undefined, undefined, undefined, 'outs')).model;
    const m = draftMap(
      { kind: 'outs', sheet: main.sheet, phase: 'sven', slots: main.props, skip: [], grow: [], done: true },
      main.hash,
      { id: 'o1', name: 'exod', done: true },
    ) as CellMap;
    const s = { ...s0, settings: { ...s0.settings, cellMaps: [m] } } as AppState;
    expect(m.kind).toBe('outs');
    expect(tplHash(buf)).toBe(main.hash);
    const r = await fillOuts(buf, s, D);
    const sizes = await sizesOf(r.data);
    expect(sizes.every((x) => x === 10)).toBe(true);
    const ws = await (await Workbook.open(r.data)).sheet('ΕΞΟΔΟΥΧΟΙ');
    expect(Math.max(...[4, 5, 6, 7, 8].map((i) => ws.rowHeight(i)))).toBeGreaterThan(15); // the row of the long name grew
  });
});

// ---------- P-059
describe('P-059 duty form lists', () => {
  it('a long absence text and note still show whole: the column widens (no cut)', async () => {
    let seq = 0;
    const ctx: Ctx = { today: D, newId: () => 'w' + ++seq };
    let s = fakeState(60);
    s = apply(
      s,
      {
        t: 'declare',
        cmd: { type: 'NOS', pids: [3], from: D, to: '2026-10-25', note: '401 ΓΣΝΑ ΜΕ ΜΑΚΡΥ ΚΕΙΜΕΝΟ' } as never,
      },
      ctx,
    ).state;
    const r = await fillFroura(fs.readFileSync(path.join(__dirname, '..', 'templates', 'froura.xlsx')), s, D);
    const ws = await (await Workbook.open(r.data)).sheet(0);
    const hit = [...ws.cells()].find((c) => c.inner.includes('ΕΙΣΑΓΩΓΗ ΣΕ ΝΟΣΟΚΟΜΕΙΟ'))!;
    const need = textPx('ΕΙΣΑΓΩΓΗ ΣΕ ΝΟΣΟΚΟΜΕΙΟ', { name: 'Arial', sz: 12, b: false });
    expect(ws.colWidth(hit.c) * 7).toBeGreaterThanOrEqual(need);
  });
});
