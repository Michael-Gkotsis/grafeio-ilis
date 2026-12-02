// Pieces of the adaptive fill: the tiny evaluator, restoring lost total formulas, the data sheet of COUNTIFS templates, the unit's own rules,
// the safe writer's data areas, and the detector gap (two or more blank separator columns).
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { modelOfBuffer } from '../src/main/bookModel';
import { findSoffice } from '../src/main/xlsConvert';
import { Workbook } from '../src/main/xlsx';
import { safeWrite } from '../src/main/safeWrite';
import { fillAdaptive, restoreFormulas, applyFormulaFixes } from '../src/main/fillAdaptive';
import { Evaluator, UNSUPPORTED, critMatches } from '../src/core/excel-in/sheetEval';
import { detectBook } from '../src/shared/shape';
import { colLetter, key as cellKey } from '../src/shared/sheetModel';
import { genFillMock } from './mockgen';
import { hkaiClassify, postBy } from '../src/shared/rules';
import { upper } from '../src/shared/text';
import { hkOrgans } from '../src/shared/hkaiText';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { AssetRow } from '../src/core/assets/assets';
import { vehRowOf } from '../src/core/assets/vehicles';

// ------------------------------------------------------------------ the evaluator
const sheet = (name: string, rows: (string | number | null)[][], formulas: Record<string, string> = {}) => ({
  name,
  state: 'visible' as const,
  rows,
  fx: new Set(Object.keys(formulas)),
  formulas: new Map(Object.entries(formulas)),
  merges: [],
  validations: [],
});
describe('evaluator', () => {
  const data = sheet('Παρουσιολόγιο', [
    ['ΒΑΘΜΟΣ', 'ΚΑΤΑΣΤΑΣΗ'],
    ['ΛΧΙΑΣ', 'ΠΑΡΩΝ'],
    ['ΛΧΙΑΣ', 'ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ'],
    ['λχιας', 'Κανονική Άδεια'],
    ['ΔΝΕΑΣ', 'ΠΑΡΩΝ'],
    ['ΛΧΙΑΣ ΕΠΟΠ', 'ΠΑΡΩΝ'],
  ]);
  const front = sheet('Εμπρός', [[3, 4, null, null, null, null, null]], {
    '0:2': 'SUM(A1:B1)',
    '0:3': 'COUNTIF(\'Παρουσιολόγιο\'!A:A,"ΛΧΙΑΣ")',
    '0:4': 'COUNTIFS(\'Παρουσιολόγιο\'!A:A,"ΛΧΙΑΣ*",Παρουσιολόγιο!B:B,"ΠΑΡΩΝ")',
    '0:5': 'C1*2-A1/3+(B1-1)',
    '0:6': 'INDIRECT("A1")',
  });
  const ev = new Evaluator([front, data]);
  it('numbers, ranges, other sheets, whole columns, quoted words, wildcards', () => {
    expect(ev.cell(front, 0, 2)).toBe(7);
    expect(ev.cell(front, 0, 3)).toBe(3); // case-insensitive: «λχιας» counts, «ΛΧΙΑΣ ΕΠΟΠ» does not
    expect(ev.cell(front, 0, 4)).toBe(2); // ΛΧΙΑΣ* and ΠΑΡΩΝ
    expect(ev.cell(front, 0, 5)).toBe(7 * 2 - 1 + 3);
  });
  it('what it cannot evaluate is never a number', () => {
    expect(ev.cell(front, 0, 6)).toBe(UNSUPPORTED);
  });
  it('words with wildcards', () => {
    expect(critMatches('ΛΧ*', 'ΛΧΙΑΣ')).toBe(true);
    expect(critMatches('Λ?ΙΑΣ', 'ΛΧΙΑΣ')).toBe(true);
    expect(critMatches('ΛΧΙΑΣ', 'ΛΧΙΑΣ ΕΠΟΠ')).toBe(false);
    expect(critMatches('~*', '*')).toBe(true);
  });
  it('a cycle does not hang', () => {
    const c = sheet('C', [[null, null]], { '0:0': 'B1+1', '0:1': 'A1+1' });
    expect(new Evaluator([c]).cell(c, 0, 0)).toBe(UNSUPPORTED);
  });
});

// ------------------------------------------------------------------ the safe writer: data areas and exact words
async function tiny(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const w = wb.addWorksheet('Δεδομένα');
  w.getCell('A1').value = 'ΒΑΘΜΟΣ';
  w.getCell('A2').value = 'ΠΑΛΙΟ ΚΕΙΜΕΝΟ';
  w.getCell('A3').value = { formula: 'A2', result: 'x' } as ExcelJS.CellFormulaValue;
  w.getCell('B2').value = 5;
  return Buffer.from(await wb.xlsx.writeBuffer());
}
describe('safeWrite data areas', () => {
  it('replaces text inside a data box, past the used area, but never a formula or a header outside the box', async () => {
    const wb = await Workbook.open(await tiny());
    const r = await safeWrite(
      wb,
      [
        { sheet: 'Δεδομένα', r: 1, c: 0, value: 'Κανονική Άδεια', exact: true },
        { sheet: 'Δεδομένα', r: 2, c: 0, value: 'ΧΧ' },
        { sheet: 'Δεδομένα', r: 40, c: 0, value: 'ΜΑΚΡΙΑ' },
        { sheet: 'Δεδομένα', r: 0, c: 0, value: 'ΝΕΟ ΒΑΘΜΟΣ' },
      ],
      { dataBoxes: [{ sheet: 'Δεδομένα', r1: 1, c1: 0, r2: 45, c2: 3 }] },
    );
    expect(r.written.map((w) => w.ref)).toEqual(['A2', 'A41']);
    expect(r.written[0].value).toBe('Κανονική Άδεια'); // exact: not turned into capitals
    expect(r.refused.map((x) => x.ref + ':' + x.reason)).toEqual(['A3:formula', 'A1:label']);
  });
  it('without a box text is still a label', async () => {
    const wb = await Workbook.open(await tiny());
    const r = await safeWrite(wb, [{ sheet: 'Δεδομένα', r: 1, c: 0, value: 'Χ' }]);
    expect(r.refused[0].reason).toBe('label');
  });
});

// ------------------------------------------------------------------ restoring formulas
const soffice = findSoffice();
async function recalc(buf: Buffer) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grafeio-lo-'));
  try {
    const prof = path.join(dir, 'prof', 'user');
    fs.mkdirSync(prof, { recursive: true });
    fs.writeFileSync(
      path.join(prof, 'registrymodifications.xcu'),
      '<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item></oor:items>',
    );
    const f = path.join(dir, 'a.xlsx');
    fs.writeFileSync(f, buf);
    execFileSync(
      soffice!,
      [
        '--headless',
        '--norestore',
        '-env:UserInstallation=file://' + path.join(dir, 'prof'),
        '--convert-to',
        'xlsx:Calc MS Excel 2007 XML',
        '--outdir',
        path.join(dir, 'out'),
        f,
      ],
      { timeout: 120000, stdio: 'ignore' },
    );
    return await modelOfBuffer(fs.readFileSync(path.join(dir, 'out', 'a.xlsx')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
// the template of a mock with every formula turned into the plain number it had (as in a unit file that lost its formulas)
async function numbersOnly(buf: Buffer): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  wb.eachSheet((ws) =>
    ws.eachRow((row) =>
      row.eachCell((c) => {
        if (c.value && typeof c.value === 'object' && 'formula' in c.value) c.value = 7;
      }),
    ),
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
describe('totals without formulas', () => {
  const calm = {
    countifs: false,
    originSplit: false,
    rankSplit: false,
    unknownRow: false,
    dropRows: false,
    drop: 0,
    typo: false,
    hospitalSplit: false,
    dupHeader: false,
    ownCols: 0,
    seps: false,
    totals: 'formulas' as const,
  };
  it('are computed and written as numbers; restoreFormulas proposes SUMs, applying them is separate and gives the same numbers', async () => {
    for (let seed = 1; seed <= 4; seed++) {
      const m = await genFillMock(seed, calm);
      const flat = await numbersOnly(m.buf);
      const { buffer, report } = await fillAdaptive(flat, m.s, m.date, m.profile);
      // every total cell now holds the engine's number (nothing was a formula, so nothing was kept)
      expect(report.kept).toBe(0);
      const filled = await modelOfBuffer(buffer);
      const fx = restoreFormulas(filled);
      expect(fx.length).toBeGreaterThan(0);
      for (const f of fx) expect(f.formula).toMatch(/^[A-Z0-9:,+\-()]*$|^SUM\(/);
      // a proposal is a list: nothing changed yet
      expect((await modelOfBuffer(buffer))[0].formulas.size).toBe(0);
      const ap = await applyFormulaFixes(buffer, fx);
      expect(ap.applied.length).toBe(fx.length);
      expect(ap.skipped.length).toBe(0);
      const back = await modelOfBuffer(ap.buffer);
      expect(back[0].formulas.size).toBe(fx.length);
      // the cells that were not total cells are the same
      for (let r = 0; r < filled[0].rows.length; r++)
        for (let c = 0; c < (filled[0].rows[r]?.length ?? 0); c++)
          if (!back[0].fx.has(cellKey(r, c)))
            expect(back[0].rows[r]?.[c] ?? null).toEqual(filled[0].rows[r]?.[c] ?? null);
      if (soffice) {
        const lo = await recalc(ap.buffer);
        for (const f of fx) {
          const v = lo[0].rows[f.r]?.[f.c];
          const was = filled[0].rows[f.r]?.[f.c];
          const t = m.truth.get(f.r + ':' + f.c);
          if (t != null && !m.s.settings.hkai)
            expect(v ?? 0, 'seed ' + seed + ' ' + f.ref + ' ' + f.formula + ' was ' + was).toBe(t);
        }
      }
    }
  }, 300000);
  // 17/11 (#352): Άγνοια / Λιποταξία / Αδικαιολόγητη απουσία count in the «Αγνοούμενοι / αδικαιολόγητα» column. A unit's template without that
  // column: the people are reported in plain words (not the key «adik»), and a Σύνολο απόντων written as a number still counts them
  it('a template with no column for the new statuses: plain-words warning; a total written as a number still counts them', async () => {
    let numbers = 0, formulas = 0;
    for (let seed = 1; seed <= 150 && (numbers < 3 || formulas < 3); seed++) {
      for (const totals of ['numbers', 'formulas'] as const) {
        const m = await genFillMock(seed, { ...calm, drop: 8, adik: true, totals });
        const n = hkaiClassify(m.s, m.date).who.filter(w => w.col === 'adik').length; if (!n) continue;
        const { buffer, report } = await fillAdaptive(m.buf, m.s, m.date, m.profile);
        const lost = report.unplacedStates.find(x => x.key === 'adik'); if (!lost) continue;
        expect(lost.n).toBeLessThanOrEqual(n);
        const w = report.warnings.filter(x => x.includes('Αγνοούμενοι / αδικαιολόγητα')); expect(w.length, 'seed ' + seed).toBe(1);
        expect(w[0]).toMatch(lost.n === 1 ? /^1 άτομο .* δεν έχει στήλη/ : new RegExp('^' + lost.n + ' άτομα .* δεν έχουν στήλη'));
        expect(report.warnings.join(' ')).not.toMatch(/«adik»/);
        if (totals === 'numbers') {
          // nothing is a formula: every total the engine wrote is the true number, the missing column's people included
          const back = (await modelOfBuffer(buffer))[0];
          for (const [k, t] of m.truth) { const [r, c] = k.split(':').map(Number); const v = back.rows[r]?.[c]; if (typeof v === 'number' || v == null) expect(v ?? 0, 'seed ' + seed + ' ' + k).toBe(t); }
          numbers++;
        } else {
          // the template's own Σύνολο απόντων sums its columns: the cross-check says so instead of hiding it
          expect(report.cross.mismatches.length, 'seed ' + seed).toBeGreaterThan(0);
          expect(report.warnings.some(x => /Έλεγχος με τους τύπους του εντύπου/.test(x))).toBe(true);
          formulas++;
        }
      }
    }
    expect(numbers).toBeGreaterThanOrEqual(3); expect(formulas).toBeGreaterThanOrEqual(3);
  }, 300000);
  it('a cell that has a formula is never proposed, never rewritten', async () => {
    const m = await genFillMock(2, calm);
    expect(restoreFormulas(await modelOfBuffer(m.buf))).toEqual([]);
    const model = await modelOfBuffer(m.buf);
    const f = [...model[0].formulas.keys()][0].split(':').map(Number);
    const r = await applyFormulaFixes(m.buf, [
      { sheet: m.sheet, r: f[0], c: f[1], ref: colLetter(f[1]) + (f[0] + 1), formula: '1+1', why: 'x' },
    ]);
    expect(r.applied).toEqual([]);
    expect(r.skipped.length).toBe(1);
  });
});

// ------------------------------------------------------------------ COUNTIFS templates: the data sheet
describe('data sheet of a COUNTIFS template', () => {
  it("one row per person in the file's own words; headers stay; old sample rows are replaced", async () => {
    let seen = 0;
    for (let seed = 1; seed <= 40 && seen < 3; seed++) {
      const m = await genFillMock(seed, { countifs: true, originSplit: false });
      const { buffer, report } = await fillAdaptive(m.buf, m.s, m.date, m.profile);
      if (!report.data) continue;
      seen++;
      const after = await modelOfBuffer(buffer);
      const d = after.find((x) => x.name === m.dataSheet)!;
      const headerRow = d.rows.findIndex((r) => r?.some((v) => v === 'ΒΑΘΜΟΣ'));
      expect(d.rows[headerRow]).toContain('ΟΝΟΜΑΤΕΠΩΝΥΜΟ');
      const rankCol = d.rows[headerRow].indexOf('ΒΑΘΜΟΣ');
      const filled = d.rows.slice(headerRow + 1).filter((r) => r && r[rankCol] != null && r[rankCol] !== '');
      expect(filled.length).toBe(report.data.rows);
      expect(filled.some((r) => /^ΔΕΙΓΜΑ ΟΝΟΜΑ\d+$/.test(String(r[rankCol + 1])))).toBe(false); // the old sample people are gone
      // the words are the ones the template's formulas count
      const words = new Set([
        ...report.data.vocab.filter((v) => v.source === 'formula').map((v) => v.text.toLowerCase()),
      ]);
      for (const r of filled)
        expect(
          words.has(String(r[rankCol]).toLowerCase()) || String(r[rankCol]).toLowerCase() === 'ΠΑΡΩΝ'.toLowerCase(),
        ).toBe(true);
      expect(report.data.vocab.length).toBeGreaterThan(3);
      expect(report.cross.checked).toBeGreaterThan(20);
    }
    expect(seen).toBe(3);
  });
  it('a person whose state has no word in the file is reported, not guessed', async () => {
    let checked = 0;
    for (let seed = 1; seed <= 60 && checked < 2; seed++) {
      const m = await genFillMock(seed, { countifs: true, originSplit: false });
      const { buffer, report } = await fillAdaptive(m.buf, m.s, m.date, m.profile);
      if (!report.data || !report.unplacedStates.length) continue;
      checked++;
      expect(report.data.unwritable.some((x) => /κατάσταση «/.test(x))).toBe(true);
      expect(report.warnings.some((x) => /δεν γράφτηκαν ή γράφτηκαν χωρίς κατάσταση/.test(x))).toBe(true);
      void buffer;
    }
    expect(checked).toBe(2);
  });
  it('words from cell references (the row label, the column header) are the words written', async () => {
    let found = 0;
    for (let seed = 1; seed <= 80 && found < 1; seed++) {
      const m = await genFillMock(seed, { countifs: true, originSplit: false, words: 'labels' });
      const { report } = await fillAdaptive(m.buf, m.s, m.date, m.profile);
      if (!report.data) continue;
      found++;
      expect(
        report.data.vocab.some((v) => v.source === 'formula' && v.concept && /^(hkrow|rank):/.test(v.concept)),
      ).toBe(true);
      expect(report.cross.mismatches.length).toBeLessThan(report.cross.checked);
    }
    expect(found).toBe(1);
  });
});

// ------------------------------------------------------------------ the unit's own rules
describe('own columns', () => {
  it('a column mapped by the profile is written; the same template without the profile reports it and writes nothing there', async () => {
    let n = 0;
    for (let seed = 1; seed <= 80 && n < 3; seed++) {
      const m = await genFillMock(seed, { countifs: false, ownCols: 2, typo: false, originSplit: false });
      if (!m.profile) continue;
      n++;
      const own = Object.keys(m.profile.rules!.cols);
      const withP = await fillAdaptive(m.buf, m.s, m.date, m.profile, { dryRun: true });
      const without = await fillAdaptive(m.buf, m.s, m.date, null, { dryRun: true });
      const colsOwn = withP.report.written.filter((w) => w.sheet === m.sheet);
      expect(own.length).toBeGreaterThan(0);
      expect(colsOwn.length).toBeGreaterThan(without.report.written.length);
      // without the rule the columns are reported, with data, and not written
      const cols = new Set(
        without.report.unmappedCols.filter((x) => x.hasData || x.text).map((x) => x.text.toLowerCase()),
      );
      expect([...cols].length).toBeGreaterThan(0);
      for (const w of without.report.written)
        expect(without.report.unmappedCols.some((c) => c.ref === colLetter(w.c))).toBe(false);
      expect(withP.report.cross.mismatches.length).toBeLessThanOrEqual(without.report.cross.mismatches.length + 40);
    }
    expect(n).toBe(3);
  });
});

// ------------------------------------------------------------------ the detector gap
async function matrixFile(sep: number, dot: boolean): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const w = wb.addWorksheet('Φύλλο');
  const heads = [
    'Τοποθετημένοι',
    'Προσκολλημένοι',
    'Σύνολο',
    null,
    'Υπηρεσία εντός στρατοπέδου',
    'Ελεύθεροι υπηρεσίας',
    'Τιμωρημένοι',
    null,
    'Κανονικές άδειες',
    'Αναρρωτικές άδειες',
    'Νοσοκομείο',
    'Σύνολο απόντων',
  ];
  const rows = [
    'Επίλαρχοι',
    'Ίλαρχοι',
    'Ανθυπίλαρχοι-Ανθλγοι',
    'Ανθυπασπιστές',
    'Αρχιλοχίες',
    'Λοχίες',
    'Δεκανείς',
    'Στρατιώτες',
  ];
  w.getCell(3, 1).value = 'ΒΑΘΜΟΙ';
  let c = 2;
  const at: number[] = [];
  heads.forEach((h) => {
    if (h === null) {
      c += dot ? 0 : sep;
      if (dot) {
        w.getCell(3, c).value = '·';
        c += 1;
      }
      return;
    }
    w.getCell(3, c).value = h;
    at.push(c);
    c++;
  });
  rows.forEach((r, i) => {
    w.getCell(4 + i, 1).value = r;
    at.forEach((cc) => {
      w.getCell(4 + i, cc).value = (i * 7 + cc) % 5;
    });
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
describe('detector gap: separator columns', () => {
  for (const [sep, dot] of [
    [1, false],
    [2, false],
    [3, false],
    [4, false],
    [1, true],
  ] as const) {
    it(
      (dot ? 'a «·» column' : sep + ' blank column' + (sep > 1 ? 's' : '')) +
        ' between the groups keeps ONE table with every column',
      async () => {
        const shape = detectBook({ sheets: await modelOfBuffer(await matrixFile(sep, dot)) });
        const ms = shape.sheets[0].regions.filter((x) => x.type === 'matrix');
        expect(ms.length).toBe(1);
        const m = ms[0];
        if (m.type !== 'matrix') throw new Error('x');
        const got = m.cols.filter((x) => x.match.confidence === 'sure').map((x) => x.match.concept);
        for (const k of ['placed', 'attached', 'sum', 'yp', 'ey', 'tim', 'ka', 'an', 'nos', 'sumA'])
          expect(got, k).toContain('hkcol:' + k);
        expect(
          m.cols.filter(
            (x) => x.match.confidence === 'sure' && x.match.concept !== 'hkcol:' + (x.match.concept || '').slice(6),
          ).length,
        ).toBe(0);
      },
    );
  }
  it('two valid tables side by side stay two (a list is not swallowed)', async () => {
    const wb = new ExcelJS.Workbook();
    const w = wb.addWorksheet('Λίστες');
    ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ'].forEach((h, i) => {
      w.getCell(1, 1 + i).value = h;
    });
    ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ'].forEach((h, i) => {
      w.getCell(1, 8 + i).value = h;
    });
    for (let r = 0; r < 8; r++) {
      w.getCell(2 + r, 1).value = r + 1;
      w.getCell(2 + r, 2).value = 'ΣΤΡ';
      w.getCell(2 + r, 3).value = 'ΑΑΑ' + r;
      w.getCell(2 + r, 4).value = 'ΒΒΒ';
      w.getCell(2 + r, 8).value = r + 1;
      w.getCell(2 + r, 9).value = 'ΣΤΡ';
      w.getCell(2 + r, 10).value = 'ΓΓΓ' + r;
      w.getCell(2 + r, 11).value = 'ΔΔΔ';
    }
    const shape = detectBook({ sheets: await modelOfBuffer(Buffer.from(await wb.xlsx.writeBuffer())) });
    expect(shape.sheets[0].regions.filter((x) => x.type === 'list').length).toBe(2);
  });
  it('a short right part of a list after 2 blank columns joins the list; its columns are found', async () => {
    const wb = new ExcelJS.Workbook();
    const w = wb.addWorksheet('Λίστα');
    ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ'].forEach((h, i) => {
      w.getCell(1, 1 + i).value = h;
    });
    w.getCell(1, 7).value = 'ΤΗΛΕΦΩΝΟ';
    for (let r = 0; r < 8; r++) {
      w.getCell(2 + r, 1).value = r + 1;
      w.getCell(2 + r, 2).value = 'ΣΤΡ';
      w.getCell(2 + r, 3).value = 'ΑΑΑ' + r;
      w.getCell(2 + r, 4).value = 'ΒΒΒ';
      w.getCell(2 + r, 7).value = '69' + (10000000 + r);
    }
    const shape = detectBook({ sheets: await modelOfBuffer(Buffer.from(await wb.xlsx.writeBuffer())) });
    const l = shape.sheets[0].regions.filter((x) => x.type === 'list');
    expect(l.length).toBe(1);
    if (l[0].type !== 'list') throw new Error('x');
    expect(l[0].cols.some((c) => c.match.concept === 'person:phone' && c.match.confidence !== 'unknown')).toBe(true);
  });
});

// 18/11: τύποι του εντύπου μιας μονάδας με αποθηκευμένες (παλιές) τιμές, π.χ. COUNTIF στο Παρουσιολόγιο. Το LibreOffice με τις
// προεπιλογές του (δεν ξαναϋπολογίζει αρχεία του Excel) έδειχνε τα παλιά νούμερα. Τώρα το αρχείο βγαίνει χωρίς αποθηκευμένες τιμές τύπων.
async function staleCache(buf: Buffer): Promise<Buffer> {
  const JSZip = (await import('jszip')).default; const z = await JSZip.loadAsync(buf);
  for (const p of Object.keys(z.files).filter(p => /^xl\/worksheets\/[^/]+\.xml$/.test(p))) {
    const x = await z.file(p)!.async('string');
    z.file(p, x.replace(/(<f\b[^>]*\/>|<\/f>)(?:<v>[^<]*<\/v>)?/g, '$1<v>999</v>'));
  }
  return z.generateAsync({ type: 'nodebuffer' });
}
async function loDefault(buf: Buffer) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grafeio-lo-'));
  try {
    const f = path.join(dir, 'a.xlsx'); fs.writeFileSync(f, buf);
    execFileSync(soffice!, ['--headless', '--norestore', '-env:UserInstallation=file://' + path.join(dir, 'prof'), '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', path.join(dir, 'out'), f], { timeout: 120000, stdio: 'ignore' });
    return await modelOfBuffer(fs.readFileSync(path.join(dir, 'out', 'a.xlsx')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
describe('παλιές αποθηκευμένες τιμές τύπων', () => {
  const calm = { originSplit: false, rankSplit: false, unknownRow: false, dropRows: false, drop: 0, typo: false, hospitalSplit: false, dupHeader: false, ownCols: 0, seps: false, adik: false, totals: 'formulas' as const };
  it('το γεμάτο αρχείο δεν κρατά καμία αποθηκευμένη τιμή τύπου· το LibreOffice με τις προεπιλογές του δείχνει τα σωστά νούμερα', async () => {
    for (const [seed, countifs] of [[1, true], [2, false], [3, true]] as const) {
      const m = await genFillMock(seed, { ...calm, countifs });
      const { buffer } = await fillAdaptive(await staleCache(m.buf), m.s, m.date, m.profile);
      const JSZip = (await import('jszip')).default; const z = await JSZip.loadAsync(buffer);
      for (const p of Object.keys(z.files).filter(p => /^xl\/worksheets\/[^/]+\.xml$/.test(p))) expect(await z.file(p)!.async('string'), p).not.toMatch(/(<f\b[^>]*\/>|<\/f>)\s*<v>/);
      if (!soffice) continue;
      // ό,τι δείχνει το LibreOffice = ό,τι υπολογίζει η εφαρμογή (και η προεπισκόπηση) για κάθε τύπο του εντύπου, όχι το 999
      const lo = await loDefault(buffer); const sh = lo.find(x => x.name === m.sheet)!; const mine = await modelOfBuffer(buffer); const ev = new Evaluator(mine); const fm = mine.find(x => x.name === m.sheet)!; let n = 0;
      for (const k of m.formulaCells) { const [r, c] = k.split(':').map(Number); const want = ev.cell(fm, r, c); if (typeof want !== 'number') continue; expect(sh.rows[r]?.[c] ?? 0, 'seed ' + seed + ' ' + colLetter(c) + (r + 1)).toBe(want); n++; }
      expect(n).toBeGreaterThan(0);
    }
  }, 300000);
});

// 18/11 (ΗΚΑΛ Λόχου Σκαπανέων): «ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ … - ΤΗΣ» με την ημερομηνία σε δικό της κελί δεξιά, «Πυλί, Κως,» | ημερομηνία,
// και η πίσω όψη με ημερομηνία στην ίδια θέση. Έμεναν οι παλιές (14/8/2024).
describe('ημερομηνία σε δικό της κελί', () => {
  const calm = { originSplit: false, rankSplit: false, unknownRow: false, dropRows: false, drop: 0, typo: false, hospitalSplit: false, dupHeader: false, ownCols: 0, seps: false, adik: false, totals: 'formulas' as const, countifs: false };
  it('δίπλα στον τίτλο και στον τόπο γράφεται η μέρα της αναφοράς· η ίδια θέση της πίσω όψης επίσης· τύπος, μακρινή ημερομηνία και άλλο κελί μένουν', async () => {
    const m = await genFillMock(5, calm);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(m.buf);
    const fr = wb.getWorksheet(m.sheet)!; const old = new Date(Date.UTC(2024, 7, 14)), old8 = new Date(Date.UTC(2024, 7, 8)), far = new Date(Date.UTC(2023, 0, 2));
    const R = fr.rowCount + 3;
    fr.getCell(R, 1).value = '            ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ ΛΟΧΟΥ ΣΚΑΠΑΝΕΩΝ - ΤΗΣ'; fr.getCell(R, 9).value = old; fr.getCell(R, 9).numFmt = 'd/m/yyyy';
    fr.getCell(R + 2, 5).value = 'Πυλί, Κως,'; fr.getCell(R + 2, 7).value = old; fr.getCell(R + 2, 7).numFmt = 'd-mmm-yy';
    fr.getCell(R + 4, 5).value = 'Αθήνα,'; fr.getCell(R + 4, 7).value = { formula: 'TODAY()', result: old } as never; fr.getCell(R + 4, 7).numFmt = 'd-mmm-yy';
    fr.getCell(R + 6, 2).value = far; fr.getCell(R + 6, 2).numFmt = 'd/m/yyyy';
    const back = wb.addWorksheet('Πίσω Όψη');
    back.getCell(R, 9).value = old8; back.getCell(R, 9).numFmt = 'd-mmm-yy';           // ίδια θέση, 6 μέρες πριν: γράφεται
    back.getCell(R + 2, 7).value = far; back.getCell(R + 2, 7).numFmt = 'd-mmm-yy';    // ίδια θέση, μακρινή: μένει
    back.getCell(R + 3, 3).value = old; back.getCell(R + 3, 3).numFmt = 'd-mmm-yy';    // άλλη θέση: μένει
    const tpl = Buffer.from(await wb.xlsx.writeBuffer());
    const { buffer, report } = await fillAdaptive(tpl, m.s, m.date, m.profile);
    expect(report.warnings.join('\n')).not.toContain('ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ ΛΟΧΟΥ');
    const out = await modelOfBuffer(buffer); const f = out.find(x => x.name === m.sheet)!, b = out.find(x => x.name === 'Πίσω Όψη')!;
    const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v));
    expect(day(f.rows[R - 1][8])).toBe(m.date); expect(day(f.rows[R + 1][6])).toBe(m.date);
    expect(f.rows[R - 1][0]).toContain('ΤΗΣ'); expect(f.rows[R + 1][4]).toBe('Πυλί, Κως,');
    expect(f.fx.has((R + 3) + ':6')).toBe(true); expect(day(f.rows[R + 5][1])).toBe('2023-01-02');
    expect(day(b.rows[R - 1][8])).toBe(m.date); expect(day(b.rows[R + 1][6])).toBe('2023-01-02'); expect(day(b.rows[R + 2][2])).toBe('2024-08-14');
    // η μορφή του κελιού μένει του εντύπου (ημερομηνία)
    const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(buffer); expect(wb2.getWorksheet(m.sheet)!.getCell(R + 2, 7).numFmt).toBe('d-mmm-yy');
  }, 120000);
});

// 18/11 (ΗΚΑΛ Λόχου Σκαπανέων): κάτω από τον πίνακα κουτάκια «ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ», «ΑΠΟΣΠΑΣΗ - ΔΙΑΘΕΣΗ»… με ονόματα, ένα ανά γραμμή.
// Έμεναν τα ονόματα της μέρας που φτιάχτηκε το πρότυπο.
describe('κουτάκια με ονόματα κάτω από τον πίνακα', () => {
  const calm = { originSplit: false, rankSplit: false, unknownRow: false, dropRows: false, drop: 0, typo: false, hospitalSplit: false, dupHeader: false, ownCols: 0, seps: false, adik: false, totals: 'formulas' as const, countifs: false };
  const thin = { style: 'thin' as const };
  it('τα σημερινά ονόματα στη θέση των παλιών· περισσότερα από τις γραμμές στην τελευταία· άγνωστη κατάσταση σβήνεται· άλλο κείμενο μένει', async () => {
    const m = await genFillMock(6, calm);
    const who = hkaiClassify(m.s, m.date).who;
    const last = (k: string) => who.filter(w => w.col === k).map(w => upper((w.p ?? w.c)!.last));
    expect(last('eid').length).toBe(2); expect(last('yp').length).toBe(3);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(m.buf); const fr = wb.getWorksheet(m.sheet)!;
    const R = fr.rowCount + 3;
    const box = (c: number, head: string, old: string[], n = old.length) => {
      fr.getCell(R, c).value = head;
      for (let i = 0; i < n; i++) { const x = fr.getCell(R + 1 + i, c); x.border = { top: thin, bottom: thin, left: thin, right: thin }; if (old[i]) x.value = old[i]; }
    };
    box(2, 'ΕΙΔΙΚΗ ΑΔΕΙΑ', ['ΣΤΡ ΠΑΠΑΔΟΠΟΥΛΟΣ Γ.', 'ΣΤΡ (ΠΖ) ΚΩΣΤΟΠΟΥΛΟΣ Α.', '', 'ΔΝΕΑΣ ΜΑΚΡΗΣ Ι.']);
    fr.getCell(R + 5, 2).value = 'Ο ΔΙΟΙΚΗΤΗΣ'; fr.getCell(R + 5, 2).border = { top: thin };           // κείμενο του εντύπου: τέλος κουτιού
    box(6, 'Υπηρεσία εντός', ['ΣΤΡ ΠΑΛΙΟΣ Β.']);                                                    // ίδιο όνομα με στήλη του πίνακα, 1 γραμμή
    box(10, 'ΚΑΡΑΝΤΙΝΑ', ['ΣΤΡ ΑΡΡΩΣΤΟΣ Δ.', '']);                                                  // κατάσταση χωρίς στήλη στον πίνακα
    box(14, 'ΠΑΡΑΤΗΡΗΣΕΙΣ', ['ΣΤΡ ΜΕΝΕΙ Ε.']);                                                       // δεν είναι κατάσταση: δεν αγγίζεται
    const tpl = Buffer.from(await wb.xlsx.writeBuffer());
    const { buffer, report } = await fillAdaptive(tpl, m.s, m.date, m.profile);
    const f = (await modelOfBuffer(buffer)).find(x => x.name === m.sheet)!;
    const at = (r: number, c: number) => String(f.rows[r - 1]?.[c - 1] ?? '');
    // ΕΙΔΙΚΗ ΑΔΕΙΑ: 2 σημερινοί στις 2 πρώτες, οι άλλες άδειες· «Ο ΔΙΟΙΚΗΤΗΣ» μένει
    const eid = [at(R + 1, 2), at(R + 2, 2)];
    for (const l of last('eid')) expect(eid.some(x => x.includes(l))).toBe(true);
    for (const x of eid) expect(x).toBe(upper(x));
    expect(at(R + 3, 2)).toBe(''); expect(at(R + 4, 2)).toBe(''); expect(at(R + 5, 2)).toBe('Ο ΔΙΟΙΚΗΤΗΣ');
    expect(buffer.toString('latin1')).not.toContain('ΠΑΠΑΔΟΠΟΥΛΟΣ');
    // Υπηρεσία εντός: 3 ονόματα σε 1 γραμμή, χωρισμένα με κόμμα
    const yp = at(R + 1, 6); expect(yp.split(', ').length).toBe(3); for (const l of last('yp')) expect(yp).toContain(l);
    // ΚΑΡΑΝΤΙΝΑ: σβήστηκε, με προειδοποίηση· ΠΑΡΑΤΗΡΗΣΕΙΣ: ίδιο
    expect(at(R + 1, 10)).toBe(''); expect(report.warnings.join('\n')).toContain('«ΚΑΡΑΝΤΙΝΑ»');
    expect(at(R + 1, 14)).toBe('ΣΤΡ ΜΕΝΕΙ Ε.');
    expect(report.boxes!.map(b => [b.text, b.how, b.slots, b.people])).toEqual([
      ['ΕΙΔΙΚΗ ΑΔΕΙΑ', 'word', 4, 2], ['Υπηρεσία εντός', 'col', 1, 3], ['ΚΑΡΑΝΤΙΝΑ', 'none', 2, 0]
    ]);
  }, 120000);
});

// 18/11 (ΗΚΑΛ Λόχου Σκαπανέων): η πίσω όψη με «Νυχτοφρουρές»/«24ωρες» και πίνακα οχημάτων με γραμμή ανά είδος («1/4 τόνων»… «ΣΥΝΟΛΟ»),
// σε άλλο φύλλο από τις ΜΕΤΑΒΟΛΕΣ. Έμεναν κενά/0.
describe('πίσω όψη: φρουρές και οχήματα ανά είδος', () => {
  const calm = { originSplit: false, rankSplit: false, unknownRow: false, dropRows: false, drop: 0, typo: false, hospitalSplit: false, dupHeader: false, ownCols: 0, seps: false, adik: false, totals: 'formulas' as const, countifs: false };
  async function book(m: Awaited<ReturnType<typeof genFillMock>>) {
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(m.buf);
    const mt = wb.addWorksheet('Μεταβολές');
    ['1. ΕΓΓΡΑΦΕΣ:', '2. ΔΙΑΓΡΑΦΕΣ:', '3. ΑΔΕΙΕΣ:', '4. ΠΟΙΝΕΣ:', '5. ΑΙΤΗΣΕΙΣ:', '6. ΛΟΙΠΑ:'].forEach((t, i) => { mt.getCell(2 + i * 4, 1).value = t; });
    const b = wb.addWorksheet('Πίσω Όψη');
    b.getCell(2, 1).value = 'Είδος Φρουράς'; b.getCell(2, 2).value = 'Αξκοι'; b.getCell(2, 3).value = 'Υπξκοι'; b.getCell(2, 4).value = 'Στρατιώτες'; b.getCell(2, 5).value = 'Σύνολο';
    b.getCell(3, 1).value = 'Νυχτοφρουρές'; b.getCell(4, 1).value = '24ωρες';
    b.getCell(2, 7).value = 'Είδη Οχημάτων'; b.getCell(2, 8).value = 'Προβλέπονται'; b.getCell(2, 9).value = 'Σε Κίνηση'; b.getCell(2, 10).value = 'Για Συντήρηση'; b.getCell(2, 11).value = 'Λόγω Βλαβών ή Ατυχήματος';
    ['1/4 τόνων', '3/4 τόνων', '2 1/2 τόνων', 'Ειδικά', 'ΣΥΝΟΛΟ'].forEach((t, i) => { b.getCell(3 + i, 7).value = t; });
    b.getCell(12, 1).value = 'Αξκοι:'; b.getCell(15, 1).value = 'Υπξκοι:';
    return Buffer.from(await wb.xlsx.writeBuffer());
  }
  function withVehicles(s0: AppState, d: string, reg: boolean): AppState {
    let k = 0; let s = s0;
    const go = (c: Command) => { s = apply(s, c, { today: d, newId: () => 'v' + ++k }).state; };
    const add = (cat: string, type: string, plate: string) => { go({ t: 'saveAsset', asset: { cat, type, no: plate, plate, state: 'ok', km: 1000 }, date: d } as Command); return s.assets!.find(x => x.plate === plate)!.id; };
    const j = add('troxofora', 'JEEP 1/4', 'ΕΣ 1'); add('troxofora', 'NISSAN 3/4', 'ΕΣ 2'); add('troxofora', 'ΜΑΝ 2 1/2', 'ΕΣ 3');
    const r = add('troxofora', 'ΜΑΝ 2 1/2', 'ΕΣ 4'); const t = add('erpystr', 'M113 ΕΙΔΙΚΑ', 'ΕΣ 5'); add('erpystr', 'LEOPARD', 'ΕΣ 6');
    go({ t: 'assetKm', id: j, date: d, km: 1050 } as Command);
    go({ t: 'assetState', id: r, state: 'repair', date: d } as Command);
    go({ t: 'assetState', id: t, state: 'immobile', why: 'ΜΠΑΤΑΡΙΕΣ', date: d } as Command);
    return { ...s, settings: { ...s.settings, hkai: { ...(s.settings.hkai || {}), vehReg: reg } } };
  }
  it('φρουρές στη στήλη «Στρατιώτες», Λ/Υ-Δ/Υ κάτω από «Υπξκοι:», κάθε όχημα στη γραμμή του είδους του και ΣΥΝΟΛΟ', async () => {
    const m = await genFillMock(5, calm); const s = withVehicles(m.s, m.date, true);
    const { buffer, report } = await fillAdaptive(await book(m), s, m.date, m.profile);
    const b = (await modelOfBuffer(buffer)).find(x => x.name === 'Πίσω Όψη')!;
    const at = (r: number, c: number) => b.rows[r - 1]?.[c - 1] ?? null;
    let night = 0, day24 = 0;
    for (const k in s.guards[m.date] || {}) { const p = postBy(s, k); if (!p) continue; if (p.kind === 'th' || p.kind === 'sk' || p.kind === 'op') night++; else day24++; }
    expect(night + day24).toBeGreaterThan(0);
    expect(at(3, 4)).toBe(night || null); expect(at(4, 4)).toBe(day24 || null);
    expect(at(3, 3)).toBe(null); expect(at(4, 3)).toBe(null);                       // όχι στη στήλη «Υπξκοι» των φρουρών
    const og = hkOrgans(s, m.date); expect(og.ly ?? og.dy).toBeDefined();
    expect(at(16, 1) == null ? null : String(at(16, 1)).slice(0, 5)).toBe(og.ly != null ? 'Λ/Υ: ' : null);
    expect(at(17, 1) == null ? null : String(at(17, 1)).slice(0, 5)).toBe(og.dy != null ? 'Δ/Υ: ' : null);
    // Προβλέπονται, Σε κίνηση, Για συντήρηση, Λόγω βλάβης
    const row = (r: number) => [8, 9, 10, 11].map(c => at(r, c));
    expect(row(3)).toEqual([1, 1, null, null]);   // 1/4
    expect(row(4)).toEqual([1, null, null, null]); // 3/4
    expect(row(5)).toEqual([2, null, 1, null]);   // 2 1/2
    expect(row(6)).toEqual([1, null, null, 1]);   // Ειδικά
    expect(row(7)).toEqual([5, 1, 1, 1]);         // ΣΥΝΟΛΟ: όσα μπήκαν σε γραμμή
    expect(at(3, 7)).toBe('1/4 τόνων');
    expect(report.warnings.join('\n')).toContain('1 όχημα δεν ταιριάζει σε γραμμή του πίνακα οχημάτων');
  }, 120000);
  it('χωρίς «Από το μητρώο οχημάτων» ο πίνακας ανά είδος δεν γράφεται και το λέει', async () => {
    const m = await genFillMock(5, calm); const s0 = withVehicles(m.s, m.date, false);
    // νούμερα με το χέρι (Ρυθμίσεις της ΗΚΑΙ): ένα είδος, δεν μοιράζονται σε γραμμές
    const s: AppState = { ...s0, settings: { ...s0.settings, hkai: { ...s0.settings.hkai, veh: { type: 'ΤΡΟΧΟΦΟΡΑ', prov: 4, kin: 1 } } } };
    const { buffer, report } = await fillAdaptive(await book(m), s, m.date, m.profile);
    const b = (await modelOfBuffer(buffer)).find(x => x.name === 'Πίσω Όψη')!;
    for (let r = 3; r <= 7; r++) for (let c = 8; c <= 11; c++) expect(b.rows[r - 1]?.[c - 1] ?? null).toBe(null);
    expect(report.warnings.join('\n')).toContain('γεμίζει μόνο με «Από το μητρώο οχημάτων»');
  }, 120000);
  it('vehRowOf: τύπος, κατηγορία, δικό πεδίο· σε δύο γραμμές = -1', () => {
    const L = ['1/4 τόνων', '3/4 τόνων', '2 1/2 τόνων', 'Ειδικά'];
    const row = (type: string, extra: Record<string, string> = {}) => ({ key: 'x', a: { type, extra }, stored: true }) as unknown as AssetRow;
    expect(vehRowOf(row('JEEP 1/4'), L, 'Τροχοφόρα')).toBe(0);
    expect(vehRowOf(row('ΜΑΝ 2 1/2'), L, 'Τροχοφόρα')).toBe(2);
    expect(vehRowOf(row('ΜΑΝ', { Τόνοι: '3/4' }), L, 'Τροχοφόρα')).toBe(1);
    expect(vehRowOf(row('M113'), L, 'Ειδικά')).toBe(3);
    expect(vehRowOf(row('ΜΑΝ 6t'), L, 'Τροχοφόρα')).toBe(null);
    expect(vehRowOf(row('ΜΑΝ 1/4 3/4'), L, 'Τροχοφόρα')).toBe(-1);
    expect(vehRowOf(row('ΜΑΝ 11/4'), L, 'Τροχοφόρα')).toBe(null);
  });
});
