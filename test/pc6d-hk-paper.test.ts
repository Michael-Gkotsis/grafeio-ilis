// biome-ignore-all format: dense test code, one line per check
// PC.6d1: a «ΗΚΑΙ» table inside a form of «Έντυπα»: the band row, the heads, bold totals, numbers or formulas, CAPITALS, an older reader.
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import type { HkTableDef } from '../src/core/hkai/hkTableDef';
import { absKeysOf, kolKeysOf } from '../src/core/people/hkRows';
import { newHkReport } from '../src/core/reports/hkForm';
import { resolveHk } from '../src/core/reports/hkResolve';
import type { Report } from '../src/core/model/reportTypes';
import { buildTemplate, fillReport, previewReport } from '../src/main/reports';
import { forBuild, rowsOf, withBuilt } from '../src/shared/reports';
import { Workbook } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const D = '2026-11-17';
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;

function world(): AppState {
  let s = fakeState(12);
  for (const [rank, hk, last] of [['ΙΛΧΟΣ', 'Ίλαρχοι', 'ΑΛΦΑ'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΓΑΜΜΑ'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΔΕΛΤΑ']])
    s = run(s, { t: 'saveCadre', cadre: { rank, hk, last, first: 'ΔΟΚΙΜΗ' } });
  const [a, b] = s.cadreList;
  s = run(s, { t: 'addCadreAbs', abs: { cid: a.id, kind: 'ka', from: D, to: D } });
  s = run(s, { t: 'addCadreAbs', abs: { cid: b.id, kind: 'yp', from: D, to: D } });
  return run(s, { t: 'declare', cmd: { type: 'PUN', pids: [3], from: D, to: D, kind: 'Κράτηση' } as never });
}
const def = (s: AppState, formulas: boolean): HkTableDef => ({
  word: 'ΗΚΑΙ', who: 'all',
  cols: [...kolKeysOf(s.settings.lists).filter((k) => k !== 'bl'), ...absKeysOf(s.settings.lists)].map((col) => ({ k: 'state' as const, col })),
  rows: { by: 'rank', hideEmpty: true },
  totals: { total: true, kolSum: true, absSum: true, avail: true, rowSums: true, ...(formulas ? { formulas: true } : {}) },
});

async function paper(s: AppState, d: HkTableDef, strip = false) {
  const made = newHkReport(s, d, { id: 'h1', name: 'ΗΚΑΙ ασκήσεως', day: D })!;
  const b = await buildTemplate(forBuild(made.build, made.form), 'blank');
  const form = { ...withBuilt(made.form, b, made.build), sigs: [] } as Report;
  const r = strip ? (({ hk: _h, ...rest }) => rest as Report)(form) : form;
  const out = await fillReport(b.data, s, r, rowsOf(s, r, D).map((x) => x.id), D, { clock: { today: D, now: 12 * 60 } });
  const wb = await Workbook.open(out.data);
  const name = wb.sheetNames()[0];
  const zip = await JSZip.loadAsync(out.data);
  return { made, b, r, out, wb, g: await wb.values(name, 200, 40), ws: await wb.sheet(name), sheet: await zip.file('xl/worksheets/sheet1.xml')!.async('string'), styles: await zip.file('xl/styles.xml')!.async('string'), tpl: b.data };
}
const rowIdx = (g: unknown[][], text: string) => g.findIndex((row) => row.includes(text));

describe('the new paper', () => {
  it('the template has a band row over the heads: a merged cell over each band, the heads below', async () => {
    const s = world();
    const p = await paper(s, def(s, false));
    const hr = rowIdx(p.g, 'ΒΑΘΜΟΣ');
    expect(hr).toBeGreaterThan(0);
    const band = p.g[hr - 1];
    expect(band.filter((x) => x === 'ΚΩΛΥΟΜΕΝΟΙ' || x === 'ΑΠΟΝΤΕΣ')).toEqual(['ΚΩΛΥΟΜΕΝΟΙ', 'ΑΠΟΝΤΕΣ']);
    const merges = p.ws.merges().filter((m) => m.r1 === hr && m.r2 === hr && m.c2 > m.c1);
    expect(merges).toHaveLength(2);
    const head = p.g[hr];
    const kol = merges[0], abs = merges[1];
    expect(head.slice(kol.c1 - 1, kol.c2).at(-1)).toBe('ΣΥΝΟΛΟ ΚΩΛΥΟΜΕΝΩΝ');
    expect(head.slice(abs.c1 - 1, abs.c2).at(-1)).toBe('ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ');
    expect(head[0]).toBe('ΒΑΘΜΟΣ');
    expect(head[1]).toBe('ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ');
    expect(head).toContain('ΔΙΑΘΕΣΙΜΟΙ');
  });
  it('the numbers equal hkaiCounts, in capitals, as numbers; the empty cells stay empty; total rows are bold', async () => {
    const s = world();
    const p = await paper(s, def(s, false));
    const h = hkaiCounts(s, D);
    const hr = rowIdx(p.g, 'ΒΑΘΜΟΣ');
    const gi = rowIdx(p.g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
    const head = p.g[hr];
    const at = (t: string) => head.indexOf(t);
    expect(p.g[gi][at('ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ')]).toBe(h.total);
    expect(p.g[gi][at('ΣΥΝΟΛΟ ΚΩΛΥΟΜΕΝΩΝ')]).toBe(h.kol);
    expect(p.g[gi][at('ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ')]).toBe(h.apo);
    expect(p.g[gi][at('ΔΙΑΘΕΣΙΜΟΙ')]).toBe(h.avail);
    expect(typeof p.g[gi][at('ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ')]).toBe('number');
    expect(p.g[hr + 1][0]).toBe(String(p.g[hr + 1][0]).toUpperCase());
    expect(p.out.warnings.filter((w) => w.includes('δεν βγαίνουν ίσα'))).toEqual([]);
    expect(p.sheet).not.toContain('<f>');
    // the bold: the cells of the grand total row use an xf with a bold font, the rows above do not
    const fonts = [...p.styles.matchAll(/<font>[\s\S]*?<\/font>|<font\/>/g)].map((m) => m[0].includes('<b/>') || m[0].includes('<b '));
    const xfs = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(p.styles)![0]).matchAll(/<xf [^>]*?fontId="(\d+)"/g)].map((m) => fonts[Number(m[1])]);
    const styleOf = (row: number, col: number) => Number(new RegExp('<c r="' + String.fromCharCode(64 + col) + (row + 1) + '"[^>]*? s="(\\d+)"').exec(p.sheet)?.[1]);
    expect(xfs[styleOf(gi, 2)]).toBe(true);
    expect(xfs[styleOf(hr + 1, 2)]).toBe(false);
  });
  it('with formulas on, the totals are SUM / minus formulas of Excel and the numbers of the people stay numbers', async () => {
    const s = world();
    const p = await paper(s, def(s, true));
    expect(p.sheet).toMatch(/<f>SUM\(/);
    expect(p.sheet).toMatch(/<f>[A-Z]+\d+-[A-Z]+\d+<\/f>/);
    const gi = rowIdx(p.g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
    const f = new RegExp('<c r="B' + (gi + 1) + '"[^>]*><f>([^<]*)</f>').exec(p.sheet)![1];
    expect(f).toMatch(/^SUM\(B\d+(:B\d+)?(,B\d+(:B\d+)?)*\)$/);
    const hr = rowIdx(p.g, 'ΒΑΘΜΟΣ');
    expect(typeof p.g[hr + 1][1]).toBe('number'); // the people of a row: a number, not a formula
  });
  it('the preview shows the same numbers as the file (the formulas are computed)', async () => {
    const s = world();
    const p = await paper(s, def(s, true));
    const pv = await previewReport(p.tpl, s, p.r, rowsOf(s, p.r, D).map((x) => x.id), D);
    expect(pv.html).toContain('ΓΕΝΙΚΟ ΣΥΝΟΛΟ');
    expect(pv.html).toContain('>' + hkaiCounts(s, D).total + '<');
  });
});

describe('every other paper stays as it was', () => {
  it('a form with no hk comes back as the same object; a template with no band has no row above the heads', async () => {
    const s = world();
    const made = newHkReport(s, def(s, false), { id: 'h1', name: 'x', day: D })!;
    const plain = { ...made.form, hk: undefined };
    expect(resolveHk(s, plain, D).r).toBe(plain);
    const noBand = { ...made.build, cols: made.build.cols.map(({ band: _b, ...c }) => c) };
    const b = await buildTemplate(noBand, 'blank');
    const wb = await Workbook.open(b.data);
    const g = await wb.values(wb.sheetNames()[0], 40, 40);
    const hr = rowIdx(g, 'ΒΑΘΜΟΣ');
    expect(g[hr - 1].some((x) => x === 'ΚΩΛΥΟΜΕΝΟΙ')).toBe(false);
    expect((await wb.sheet(wb.sheetNames()[0])).merges().filter((m) => m.r1 === hr).length).toBe(0);
  });
  it('an older version (no hk) sees a blank table with the heads and one empty row, and writes no number', async () => {
    const s = world();
    const p = await paper(s, def(s, false), true);
    const hr = rowIdx(p.g, 'ΒΑΘΜΟΣ');
    expect(p.g[hr][1]).toBe('ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ');
    expect((p.g[hr + 1] ?? []).slice(0, 6).every((x) => x == null || x === '')).toBe(true);
    expect(rowIdx(p.g, 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ')).toBe(-1);
  });
  it('the print titles repeat the band row with the heads', async () => {
    const s = world();
    const p = await paper(s, def(s, false));
    const zip = await JSZip.loadAsync(p.out.data);
    const wbx = await zip.file('xl/workbook.xml')!.async('string');
    const hr = rowIdx(p.g, 'ΒΑΘΜΟΣ');
    expect(wbx).toContain('$' + hr + ':$' + (hr + 1));
  });
});
