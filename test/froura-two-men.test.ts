// P-227 (sim Report 3, approved by Michael 7/12): a number with 2+ men on the app's own ΦΡΟΥΡΑ form keeps the names one
// under the other in ONE cell; the cell wraps and its row is at least n lines high. A row with one man does not change.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { apply, type Ctx } from '../src/shared/commands';
import { fillFroura } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const D = '2026-10-12';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'w' + ++seq };
const run = (s: AppState, c: Parameters<typeof apply>[1]) => apply(s, c, ctx).state;

/** wrap flag of a style index, read from the saved styles.xml */
async function wrapOf(data: Buffer) {
  const xml = await (await JSZip.loadAsync(data)).file('xl/styles.xml')!.async('string');
  const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml)![1].match(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)!;
  return (s: number | null) => /wrapText="1"/.test(xfs[s ?? 0]);
}
async function gate(men: number) {
  let s = run(fakeState(60), { t: 'setPhase', phase: 'sven' });
  s = run(s, {
    t: 'addBlock',
    phase: 'sven',
    name: 'Αποθήκη',
    kind: 'other',
    armed: false,
    n: 2,
    per: men,
    hrs: '08:00-20:00',
  });
  s = run(s, { t: 'autofill', date: D });
  const r = await fillFroura(T('froura.xlsx'), s, D);
  const ws = await (await Workbook.open(r.data)).sheet(0);
  const rows = Array.from({ length: 60 }, (_, i) => i + 1).filter(
    (i) => ws.get('C' + i)?.includes('\n') || ws.get('C' + i) === 'ΑΠΟΘΗΚΗ',
  );
  return { r, ws, rows, wrap: await wrapOf(r.data) };
}

describe('ΦΡΟΥΡΑ: 2 or 3 men in one number (P-227)', () => {
  it('own service table: the cell wraps and the row is as high as the lines', async () => {
    for (const men of [2, 3]) {
      const { ws, rows, wrap } = await gate(men);
      const manRows = rows.filter((i) => ws.get('C' + i)!.includes('\n'));
      expect(manRows).toHaveLength(2);
      for (const i of manRows) {
        expect(ws.get('C' + i)!.split('\n')).toHaveLength(men);
        expect(wrap(ws.style('C' + i))).toBe(true);
        expect(ws.rowHeight(i)).toBeGreaterThanOrEqual(men * 15);
      }
    }
  });
  it('a row with one man keeps one line and its height', async () => {
    const { ws, rows } = await gate(1);
    expect(rows).toEqual([expect.any(Number)]);
    for (const i of rows) expect(ws.rowHeight(i)).toBe(15);
  });
  it('the boxes of the template: a cell with 2 names wraps', async () => {
    let s = run(fakeState(60), { t: 'setPhase', phase: 'spen' });
    s = run(s, { t: 'editBlock', phase: 'spen', id: 'th', name: '', hrs: {}, per: 2 });
    s = run(s, { t: 'autofill', date: D });
    const r = await fillFroura(T('froura-spen.xlsx'), s, D);
    const ws = await (await Workbook.open(r.data)).sheet(0);
    const wrap = await wrapOf(r.data);
    expect(ws.get('C13')!.split('\n')).toHaveLength(2);
    expect(wrap(ws.style('C13'))).toBe(true);
    const merged = ws.merges().find((m) => m.c1 === 3 && m.r1 === 13)!;
    let h = 0;
    for (let i = merged.r1; i <= merged.r2; i++) h += ws.rowHeight(i);
    expect(h).toBeGreaterThanOrEqual(30);
  });
});
