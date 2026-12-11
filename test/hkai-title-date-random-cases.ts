// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Shared parts of test/hkai-title-date-random*.test.ts (ΗΚΑΙ/ΗΚΑΛ of other units: title and date in every format, Michael 24/11): the
// variants of a generated template, the state, the preview text, and the random-template cases of seeds 1..24, which the six files
// share out (seeds run in parallel; every seed and variant is checked as before). Owner layer: test only. Does NOT run anything by itself.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { fillHkai } from '../src/main/exports';
import { previewOf } from '../src/main/features/print/formPreview';
import { Workbook } from '../src/main/xlsx';
import { detectHkai } from '../src/core/excel-in/hkaiSheet';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';
import { genHkai, rng, int, pick, chance, save, col, type HkaiGen } from './tplgen';

export const D1 = '2026-11-20', D2 = '2026-11-21';
export const REF = /^[A-Z]+[1-9]\d*$/;
export type Variant = 'plain' | 'nominative' | 'dateCell' | 'sigDate' | 'formula' | 'foreign' | 'dateCell+formula' | 'sigDate+foreign';
export const DAY1 = /20(\/11\/(20)?| ΝΟΕ )26/, DAY2 = /21(\/11\/(20)?| ΝΟΕ )26/;   // «20 ΝΟΕ 26» (the app) or «20/11/26» (the form's own format)
export const VARIANTS: Variant[] = ['plain', 'nominative', 'dateCell', 'sigDate', 'formula', 'dateCell+formula', 'sigDate+foreign'];

// changes the generated form so it has the shape of the variant
export async function shape(buf: Buffer, vv: Variant, seed: number): Promise<Buffer> {
  for (const x of vv.split('+')) buf = await shape1(buf, x as Variant, seed);
  return buf;
}
async function shape1(buf: Buffer, v: Variant, seed: number): Promise<Buffer> {
  const r = rng(seed * 7 + 3); const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  let title: ExcelJS.Cell | null = null; let first: ExcelJS.Worksheet | null = null;
  wb.eachSheet(ws => { if (title) return; ws.eachRow(row => row.eachCell(c => { if (!title && typeof c.value === 'string' && /^ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ/.test(c.value)) { title = c; first = ws; } })); });
  if (!title || !first) throw new Error('χωρίς τίτλο');
  const t = title as ExcelJS.Cell; const ws = first as ExcelJS.Worksheet;
  if (v === 'nominative') t.value = pick(r, ['Ημερήσια αναφορά της _________    της        /          /          ', 'Ημερήσια Αναφορά του …….  της  ../../....', 'ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ της ______ ΤΗΣ   /   /  ']);
  if (v === 'dateCell') { t.value = 'ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ ΛΟΧΟΥ ΣΚΑΠΑΝΕΩΝ - ΤΗΣ'; const c = ws.getCell(Number(t.row), Number(t.col) + int(r, 12, 20)); c.value = new Date(Date.UTC(2024, 7, 14)); c.numFmt = 'dd/mm/yyyy'; }
  if (v === 'sigDate') { const c = ws.getCell(Number(t.row) + 40, 3); c.value = 'ΣΤΓ 915,            /         /       '; }
  if (v === 'foreign') { ws.getCell(Number(t.row) + 60, 1).value = 'ΑΠΟΥΣΙΕΣ:'; ws.getCell(Number(t.row) + 61, 1).value = 'ΑΝΑΦΟΡΕΣ:'; }
  if (v === 'formula') {
    // a table cell (column Τοποθετημένοι) with a formula that does not change
    let hit: ExcelJS.Cell | null = null;
    ws.eachRow(row => row.eachCell(c => { if (!hit && typeof c.value === 'string' && /^Στρατιώτες$/.test(c.value)) hit = ws.getCell(Number(c.row), Number(c.col) + 1); }));
    if (hit) (hit as ExcelJS.Cell).value = { formula: 'B3+1', result: 0 } as ExcelJS.CellFormulaValue;
  }
  void chance; void col;
  return save(wb);
}

export const stateOf = (lochos: boolean): AppState => { const s = fakeState(60); return lochos ? { ...s, settings: { ...s.settings, unitKind: 'lochos' } as AppState['settings'] } : s; };
export const text = async (o: { name: string; data: Buffer; warnings: string[]; sheet?: string }) => (await previewOf({ ...o, empty: [] })).sheets.map(x => x.html).join('');

// genHkai is seeded and slow (ExcelJS); the 7 variants of a seed share one template. Nobody changes it: shape() reads the buffer.
const made = new Map<string, Promise<HkaiGen>>();
export const gen = (seed: number, lochos: boolean): Promise<HkaiGen> => {
  const k = seed + ' ' + lochos;
  if (!made.has(k)) made.set(k, genHkai(seed, lochos));
  return made.get(k) as Promise<HkaiGen>;
};

/**
 * The random-template cases (title and date in every form) of seeds from..to, 7 variants each.
 * @see test/hkai-title-date-random.test.ts
 */
export function randomSeeds(from: number, to: number): void {
  describe('ΗΚΑΙ/ΗΚΑΛ: τίτλος και ημερομηνία σε τυχαία έντυπα', () => {
    for (let seed = from; seed <= to; seed++) for (const v of VARIANTS) it('seed ' + seed + ' ' + v, async () => {
      const lochos = seed % 2 === 0; const g = await gen(seed, lochos); const buf = await shape(g.buf, v, seed);
      const s = stateOf(lochos);
      // detection gives only valid cells or nothing (never «2» or «Β»)
      const wb = await Workbook.open(buf);
      for (const n of wb.sheetNames()) { const d = detectHkai({ name: n, rows: await wb.values(n, 120, 40) }, s.settings.place); expect(d.map.title === '' || REF.test(d.map.title), n + ' τίτλος ' + d.map.title).toBe(true); expect(d.map.date === '' || REF.test(d.map.date), n + ' ημερομηνία ' + d.map.date).toBe(true); }
      // without a mapping: a file, not an error; the preview refreshes when the day changes
      const a = await fillHkai(buf, s, D1, {}); const b = await fillHkai(buf, s, D2, {});
      const ta = await text(a), tb = await text(b);
      expect(ta, 'seed ' + seed + ' ' + v).toMatch(DAY1); expect(tb).toMatch(DAY2); expect(ta).not.toBe(tb);
      expect(tb).not.toMatch(DAY1);
      // «cells» from «Template…» with an invalid value («2»): still a file
      const c = await fillHkai(buf, s, D1, { cells: { title: '2', date: '2' } as never });
      expect(await text(c)).toMatch(DAY1);
    }, 60000);
  });

}
