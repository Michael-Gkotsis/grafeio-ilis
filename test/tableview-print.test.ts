// The table of «Αναλύσεις» out of the screen: the sheet «ΤΙ ΣΗΜΑΙΝΕΙ», the lines under the title, the printout in a temp
// folder and the warning for a table that does not fit A4.
import fs from 'fs';
import os from 'os';
import path from 'path';
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { analysisBook, textHeight } from '../src/main/excelAnalysis';
import { FIT_WARNING, printBook } from '../src/main/features/analysis/printBook';
import { soundPart } from '../src/main/features/analysis/sound';
import { openBook, printDefaults, readableOnA4 } from '../src/main/print';
import { formulaWords, type OwnCol, runTable, type TableDef, textsOf } from '../src/core/tableview';
import { colOf } from '../src/renderer/pages/tableview/model/edit';
import { meaningRows, MEANING_HEADS } from '../src/core/tableview/meanings';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { formatOf, outSheet } from '../src/renderer/pages/tableview/model/out';
import { fakeState } from './fixtures';
import { world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

const DAY = '2026-12-22';
const state = fakeState(20);
const moment = { today: DAY, now: 9 * 60 + 41 };
const busy = world();
const colsOf = (def: TableDef, s = state) => def.cols.map((id) => colOf(s, def, id)!);
function sheetFor(def: TableDef, meanings: boolean, state_ = state) {
  const answer = runTable(state_, def, moment);
  if (!answer.ok) throw new Error(answer.error);
  const cols = colsOf(def, state_);
  const grid = gridOf(def, answer, cols);
  return outSheet({ title: 'Δοκιμή', state: state_, def, answer, moment, grid, cols }, meanings);
}
const load = async (data: Buffer) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as unknown as ArrayBuffer);
  return wb;
};
const def = sampleViews(false).find((v) => v.id === 'month-duty-people')!.def;

describe('the sheet «ΤΙ ΣΗΜΑΙΝΕΙ»', () => {
  it('has a row for each column, in order, in capitals, A4 standing', async () => {
    const sheet = sheetFor(def, true);
    const wb = await load((await analysisBook('Υπηρεσίες', [sheet], DAY, state)).data);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['ΔΟΚΙΜΗ', 'ΤΙ ΣΗΜΑΙΝΕΙ']);
    const ws = wb.getWorksheet('ΤΙ ΣΗΜΑΙΝΕΙ')!;
    expect(ws.pageSetup.orientation).toBe('portrait');
    expect([1, 2, 3, 4].map((i) => ws.getCell(3, i).value)).toEqual(
      MEANING_HEADS.map((h) => h.toLocaleUpperCase('el').replace(/Ά/g, 'Α').replace(/Ή/g, 'Η').replace(/Ώ/g, 'Ω')),
    );
    const names = def.cols.map((_, i) => String(ws.getCell(4 + i, 1).value));
    expect(names).toHaveLength(def.cols.length);
    for (let i = 0; i < names.length; i++) {
      const cell = ws.getCell(4 + i, 2);
      expect(cell.alignment?.wrapText).toBe(true);
      expect(String(cell.value)).toBe(String(cell.value).toLocaleUpperCase('el'));
    }
  });

  it('says the closing lines only when a table of days needs it', () => {
    const cols = colsOf({ v: 1, row: { by: 'day' }, cols: ['str.present'], period: { k: 'month' } });
    expect(meaningRows(cols, { future: false, dayEnds: false })).toHaveLength(1);
    const rows = meaningRows(cols, { future: true, dayEnds: true });
    expect(rows).toHaveLength(2);
    expect(rows[1][1]).toContain('Μετρούν μόνο τις μέρες ως σήμερα');
  });

  it('is not in the book of a ready analysis, which stays as it was', async () => {
    const part = { title: 'Α', heads: ['α', 'β'], rows: [['x', 1]] as (string | number)[][] };
    const a = await analysisBook('Τ', [part], DAY, state);
    const b = await analysisBook('Τ', [{ ...part, notes: [], formats: [], meanings: [] }], DAY, state);
    expect((await load(a.data)).worksheets).toHaveLength(1);
    expect(b.data.equals(a.data)).toBe(true);
  });
});

const own = (x: Partial<OwnCol> & Pick<OwnCol, 'id' | 'name' | 'f'>): OwnCol => ({
  kind: 'free',
  show: 'num',
  dec: 0,
  end: 'same',
  ...x,
});
const col = (id: string) => ({ t: 'col' as const, id });
const PCT = own({
  id: 'own:pctaaa',
  name: 'ΣΚ στις υπηρεσίες',
  f: { t: 'op', op: 'div', a: col('pd.hol'), b: col('pd.duty') },
  show: 'pct',
  dec: 1,
  end: 'none',
  say: 'Πόσες από τις υπηρεσίες του ήταν ΣΚ',
});
const AVG = own({
  id: 'own:avgaaa',
  name: 'Μισές',
  f: { t: 'op', op: 'div', a: col('pd.duty'), b: { t: 'num', v: 2 } },
  dec: 2,
});
const withOwn = (turned = false): TableDef => ({
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['pd.duty', 'pd.hol', PCT.id, AVG.id],
  period: { k: 'month' },
  ends: ['total', 'mean'],
  own: [PCT, AVG],
  ...(turned ? { turned } : {}),
});

describe('own columns in the Excel', () => {
  it('keep their decimals and «%» in rows, closing lines and total', async () => {
    const sheet = sheetFor(withOwn(), true, busy);
    expect(sheet.formats?.[0].slice(3)).toEqual(['0.0"%"', '0.00']);
    // «no total»: a «—» has no format
    expect(sheet.totalFormats?.slice(3)).toEqual(['', '0.00']);
    // the mean line of the own columns
    expect(sheet.formats?.at(-1)?.slice(3)).toEqual(['0.0"%"', '0.00']);
    const ws = (await load((await analysisBook('x', [sheet], DAY, busy)).data)).worksheets[0];
    const first = 3 + (sheet.notes?.length ?? 0) + 1;
    expect(ws.getCell(first, 4).numFmt).toBe('0.0"%"');
    expect(ws.getCell(first, 5).numFmt).toBe('0.00');
  });

  it('keep them in a turned table', () => {
    const sheet = sheetFor(withOwn(true), false, busy);
    expect(new Set(sheet.formats?.[2].slice(1, -2))).toEqual(new Set(['0.0"%"']));
    // the «Σύνολο» column has a «—» (no format), then the mean column
    expect(sheet.formats?.[2].slice(-2)).toEqual(['', '0.0"%"']);
    expect(new Set(sheet.formats?.[3].slice(1))).toEqual(new Set(['0.00']));
  });

  it('say the sentence of the user and the formula in words', () => {
    const def = withOwn();
    const rows = meaningRows(colsOf(def), { future: true, dayEnds: false, own: def.own });
    expect(rows[2]).toEqual([PCT.name, PCT.say, formulaWords(PCT.f, textsOf(busy, def)), '']);
    expect(rows[3]).toEqual([AVG.name, '', formulaWords(AVG.f, textsOf(busy, def)), '']);
    expect(sheetFor(def, true, busy).meanings).toEqual(expect.arrayContaining(rows.slice(2)));
  });

  it('a long text gets a row as tall as its words need', () => {
    const font = { name: 'Arial', size: 12 };
    const one = textHeight('ΜΙΑ ΔΥΟ', font, 30);
    expect(one).toBeCloseTo(12 * 1.15 + 4, 5);
    // whole words: three words that do not share a line of 16 characters take three lines
    expect(textHeight('ΥΠΗΡΕΣΙΕΣ ΥΠΗΡΕΣΙΕΣ ΥΠΗΡΕΣΙΕΣ', font, 16)).toBeCloseTo(3 * 12 * 1.15 + 4, 5);
    expect(textHeight('Α'.repeat(100), font, 20)).toBeGreaterThan(5 * 12);
  });
});

describe('what a reader needs', () => {
  it('says the moment, the filters and the hidden rows under the title', async () => {
    const first = runTable(state, def, moment);
    if (!first.ok) throw new Error(first.error);
    const hide = [first.rows.find((r) => r.kind === 'row')!.key];
    const sheet = sheetFor({ ...def, hide, who: [[{ f: 'pd.duty', op: 'min', v: 0 }]] }, false);
    expect(sheet.notes?.[0]).toBe('Στοιχεία ως Τρί 22/12/2026 09:41');
    expect(sheet.notes?.[1]).toMatch(/^Φίλτρα: /);
    expect(sheet.notes?.[2]).toContain('με το χέρι');
    expect(sheet.meanings).toBeUndefined();
    const ws = (await load((await analysisBook('x', [sheet], DAY, state)).data)).worksheets[0];
    expect(String(ws.getCell(3, 1).value)).toContain('ΣΤΟΙΧΕΙΑ ΩΣ');
    expect(ws.getCell(6, 1).value).toBe(sheet.heads[0].toLocaleUpperCase('el'));
  });

  it('a number with a decimal or a sign keeps its look', () => {
    const c = (value: number, text: string) => ({ value, text, zero: false, press: false });
    expect(formatOf(c(3, '3'))).toBe('');
    expect(formatOf(c(3.2, '3,2'))).toBe('#,##0.0');
    expect(formatOf(c(1240, '1.240'))).toBe('#,##0');
    expect(formatOf(c(1.5, '+1,5'))).toBe('"+"#,##0.0;"−"#,##0.0;#,##0.0');
  });

  it('an own column says its decimals and «%», also signed, and main takes only those shapes', () => {
    const c = (value: number, text: string) => ({ value, text, zero: false, press: false });
    const made = [
      formatOf(c(3, '3'), true),
      formatOf(c(3.2, '3,2'), true),
      formatOf(c(3.25, '3,25'), true),
      formatOf(c(25, '25,0%'), true),
      formatOf(c(1240, '1.240'), true),
      formatOf(c(-2.5, '−2,50'), true),
      formatOf(c(12, '+12%'), true),
    ];
    expect(made).toEqual(['0', '0.0', '0.00', '0.0"%"', '#,##0', '"+"0.00;"−"0.00;0.00', '"+"0"%";"−"0"%";0"%"']);
    const part = { title: 'Α', heads: ['α', 'β'], rows: [['x', 1]] as (string | number)[][] };
    for (const f of ['', ...made]) expect(soundPart({ ...part, formats: [['', f]], totalFormats: ['', f] })).toBe(true);
    for (const f of ['General', '0.000', '0;[Red]0', '=1+1', '"+"0;"−"0.0;0', '0"x"', 5])
      expect(soundPart({ ...part, formats: [['', f as string]] })).toBe(false);
    expect(soundPart({ ...part, totalFormats: ['@'] })).toBe(false);
  });
});

describe('the printout', () => {
  it('writes to a temp folder and removes it when the window goes', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-print-'));
    let seen = '';
    const r = await printBook(root, 'u1', { name: 'Α.xlsx', data: Buffer.from('x') }, async (file, drop) => {
      seen = file;
      expect(fs.existsSync(file)).toBe(true);
      drop();
      return { ok: true };
    });
    expect(r.ok).toBe(true);
    expect(fs.existsSync(seen)).toBe(false);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('warns for a table too wide for A4, not for a narrow one', async () => {
    const book = async (n: number) => {
      const heads = Array.from({ length: n }, (_, i) => 'Στήλη με όνομα ' + i);
      const part = { title: 'Α', heads, rows: [heads.map(() => 12345)] };
      return openBook((await analysisBook('Τ', [part], DAY, state)).data);
    };
    const base = printDefaults('x', []);
    expect(await readableOnA4(await book(5), undefined, base)).toBe(true);
    expect(await readableOnA4(await book(40), undefined, base)).toBe(false);
    expect(FIT_WARNING).toContain('Βγάλε στήλες');
  });
});
