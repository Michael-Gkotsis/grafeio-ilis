// biome-ignore-all format: dense test code, one line per check
// PR 3 «Μετρά ως» on the app's ΗΚΑΙ / ΗΚΑΛ: the written file is opened again and its SUM formulas are computed. Fake names.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { hkaiFront } from '../src/renderer/shared/lib/sheets/hkai';
import { fillHkai } from '../src/main/exports';
import { Workbook, colName, colNum } from '../src/main/xlsx';
import type { AppState } from '../src/shared/domain';
import { ALL_ANTH, D, moved, world } from './support/ranks-side-world';

const T = fs.readFileSync(path.join(__dirname, '..', 'templates', 'hkai.xlsx'));
type Fr = Awaited<ReturnType<Workbook['sheet']>>;

/** The number of a cell; the form has only SUM(…) and «a-b» formulas in the table. */
function num(fr: Fr, ref: string): number {
  const f = fr.formula(ref);
  if (!f) return Number(fr.get(ref)) || 0;
  const sum = /^SUM\((.*)\)$/.exec(f);
  if (sum) return sum[1].split(',').reduce((a, part) => a + range(fr, part), 0);
  const [a, b] = f.split('-');
  return num(fr, a) - num(fr, b);
}
function range(fr: Fr, part: string): number {
  const [a, b = a] = part.split(':').map((r) => /^([A-Z]+)(\d+)$/.exec(r)!);
  let out = 0;
  for (let c = colNum(a[1]); c <= colNum(b[1]); c++)
    for (let r = +a[2]; r <= +b[2]; r++) out += num(fr, colName(c) + r);
  return out;
}
const label = (fr: Fr, r: number) => (fr.get('A' + r) || '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
/** The shown rows (not hidden) with their label, strength (C) and total (E). */
function table(fr: Fr) {
  const out: { r: number; name: string; c: number; e: number }[] = [];
  for (let r = 17; r < 50; r++) {
    if (fr.rowHidden(r) || !label(fr, r)) continue;
    out.push({ r, name: label(fr, r), c: num(fr, 'C' + r), e: num(fr, 'E' + r) });
    if (label(fr, r).startsWith('ΓΕΝΙΚΟ')) break;
  }
  return out;
}
async function paper(s: AppState) {
  const r = await fillHkai(T, s, D);
  const fr = await (await Workbook.open(r.data)).sheet(0);
  const t = table(fr);
  const tot = (name: string) => t.find((x) => x.name.startsWith(name))!;
  const off = tot('ΣΥΝΟΛΟ ΑΞΚΩΝ'), nco = tot('ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ');
  const names = (from: number, to: number) => t.filter((x) => x.r > from && x.r < to).map((x) => x.name);
  return { fr, t, off, nco, all: tot('ΓΕΝΙΚΟ'), offRows: t.filter((x) => x.r < off.r).map((x) => x.name), ncoRows: names(off.r, nco.r), warnings: r.warnings };
}
const AN = 'ΑΝΘΥΠΑΣΠΙΣΤΕΣ';

for (const unitKind of ['ili', 'lochos'] as const)
  describe('the paper (' + unitKind + ')', () => {
    const s0 = world({ unitKind });
    it('every ΑΝΘΣΤΗΣ → οπλίτης: one row, first of the οπλίτες; only the two group totals change', async () => {
      const a = await paper(s0), b = await paper(moved(s0, ALL_ANTH));
      expect(a.offRows).toContain(AN);
      expect(b.offRows).not.toContain(AN); expect(b.ncoRows[0]).toBe(AN);
      expect(b.t.filter((x) => x.name === AN)).toHaveLength(1);
      // the moved line is named as the form names it (not in new capitals)
      expect(b.fr.get('A' + b.t.find((x) => x.name === AN)!.r)).toBe(a.fr.get('A' + a.t.find((x) => x.name === AN)!.r));
      expect([b.off.c, b.nco.c, b.all.c]).toEqual([a.off.c - 3, a.nco.c + 3, a.all.c]);
      expect([b.off.e + b.nco.e, b.all.e]).toEqual([a.off.e + a.nco.e, a.all.e]);
      expect(a.all.c).toBe(hkaiCounts(s0, D).total);
      // every other row keeps its name and numbers
      const rest = (p: typeof a) => p.t.filter((x) => x.name !== AN && !x.name.startsWith('ΣΥΝΟΛΟ')).map((x) => [x.name, x.c, x.e]);
      expect(rest(b)).toEqual(rest(a));
    });
    it('only ΑΝΘΣΤΗΣ Β΄: two rows of the same name, each with its people', async () => {
      const a = await paper(s0), b = await paper(moved(s0, ['ΑΝΘΣΤΗΣ Β΄']));
      expect(b.t.filter((x) => x.name === AN).map((x) => x.c)).toEqual([1, 2]);
      expect(b.ncoRows[0]).toBe(AN);
      expect(new Set(b.t.filter((x) => x.name === AN).map((x) => b.fr.get('A' + x.r))).size).toBe(1);
      expect([b.off.c, b.nco.c, b.all.c, b.all.e]).toEqual([a.off.c - 2, a.nco.c + 2, a.all.c, a.all.e]);
    });
    it('a rank from the οπλίτες goes last among the officers', async () => {
      const a = await paper(s0), b = await paper(moved(s0, ['ΛΧΙΑΣ'], 'off'));
      expect(b.offRows[b.offRows.length - 1]).toBe('ΛΟΧΙΕΣ'); expect(b.ncoRows).not.toContain('ΛΟΧΙΕΣ');
      expect([b.off.c, b.nco.c, b.all.c, b.all.e]).toEqual([a.off.c + 1, a.nco.c - 1, a.all.c, a.all.e]);
    });
  });

describe('«Προβλέπονται», guests, the ΜΕΤΑΒΟΛΕΣ numbers and the screen', () => {
  it('«Προβλέπονται» goes with a whole row and stays with the first of two', async () => {
    const s0 = world({ hkai: { on: ['prov'], prov: { Ανθυπασπιστές: 4 } } });
    for (const ranks of [ALL_ANTH, ['ΑΝΘΣΤΗΣ Β΄']]) {
      const b = await paper(moved(s0, ranks));
      const rows = b.t.filter((x) => x.name === AN);
      expect(rows.map((x) => num(b.fr, 'B' + x.r))).toEqual(ranks.length === 2 ? [4] : [4, 0]);
      const inNco = ranks.length === 2;
      expect([num(b.fr, 'B' + b.off.r), num(b.fr, 'B' + b.nco.r), num(b.fr, 'B' + b.all.r)]).toEqual(inNco ? [0, 4, 4] : [4, 0, 4]);
    }
  });
  it('with a guest series both rows are there and the total is the same', async () => {
    const g = world({ mode: 'unit', centreToo: true, guests: [{ s: 'Δ', y: 2026, from: '2026-10-01' }] });
    const s = { ...g, people: g.people.map((p) => ({ ...p, active: true, essos: p.id > 7 ? '2026 Δ΄' : '2026 Γ΄', rank: 'Στρατιώτης', origin: '' })) };
    const a = await paper(s), b = await paper(moved(s, ALL_ANTH));
    expect(b.ncoRows[0]).toBe(AN); expect(b.ncoRows).toContain('ΣΤΡΑΤΙΩΤΕΣ ΕΣΣΟ 2026 Δ΄');
    expect([b.all.c, b.nco.c]).toEqual([a.all.c, a.nco.c + 3]);
  });
  it('the numbered lists at the side have no hole', async () => {
    const b = await paper(moved(world(), ALL_ANTH));
    const col: string[] = [];
    for (let r = 17; r < 40; r++) if (!b.fr.rowHidden(r) && /^\d+$/.test(b.fr.get('AC' + r) || '')) col.push(b.fr.get('AC' + r)!);
    let prev = 0;
    for (const v of col) { expect([1, prev + 1]).toContain(+v); prev = +v; }
  });
  it('the screen shows the rows of the paper', async () => {
    const s = moved(world(), ['ΑΝΘΣΤΗΣ Β΄']);
    const txt = JSON.stringify(hkaiFront(s, D, hkaiCounts(s, D)));
    expect(txt.match(/Ανθυπασπιστές/g)).toHaveLength(2);
    expect(txt).not.toContain('\u2063'); expect(txt).not.toContain('\u2064');
  });
});
