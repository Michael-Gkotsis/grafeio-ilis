// An ΗΚΑΙ column that counts the people with a value of an own field (stage 4c): the stored value, the count, the words,
// the front page of the app's ΗΚΑΙ and the table of a «Νέα ΗΚΑΙ». Made-up people only.
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import type { ValueRule } from '../src/core/conds/valueRule';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import { hkTableGrid } from '../src/core/hkai/hkTable';
import { readHkTable, type HkTableDef } from '../src/core/hkai/hkTableDef';
import { hkValueCounts, hkValueName } from '../src/core/hkai/hkValueCounts';
import type { HkValSrc } from '../src/core/model/lists';
import { hkInfoColsOf, isValSrc } from '../src/core/people/hkInfoCols';
import { newHkReport } from '../src/core/reports/hkForm';
import { hkCheckLines, resolveHk } from '../src/core/reports/hkResolve';
import { fillHkai } from '../src/main/exports';
import { buildTemplate, fillReport } from '../src/main/reports';
import { Workbook } from '../src/main/xlsx';
import type { AppState } from '../src/shared/domain';
import { forBuild, rowsOf, withBuilt } from '../src/shared/reports';
import { D, run, world } from './support/of-s3a-world';

const { s: base, keys } = world();
const s0: AppState = { ...base, cadreList: base.cadreList.map((c) => ({ ...c, hk: 'Λοχίες' })) };
const id = (k: string) => k.slice(3);
const own = (k: string, rule: ValueRule): HkValSrc => ({ k: 'own', f: id(k), rule });
const LICENCE = own(keys.one, { op: 'any', v: ['Γ', 'Δ'] });
const count = (val: HkValSrc, s: AppState = s0) => Object.values(hkValueCounts(s, D, val)).reduce((a, n) => a + n, 0);
const GONE = 'Η στήλη «Οδηγοί» ζητά πεδίο που δεν υπάρχει πια.';
const field = (k: string, s: AppState) => s.ownFields!.find((f) => f.id === id(k))!;
const hidden = (k: string): AppState => run(s0, { t: 'saveOwnField', field: { ...field(k, s0), hidden: true } });

// the reader of a stored value as the version before this one has it (copied from PC.6b)
const oldIsValSrc = (v: unknown): boolean => {
  const x = v as { k?: unknown; v?: unknown } | null;
  if (!x || typeof x.k !== 'string' || !['post', 'role', 'room', 'outs', 'stay', 'svc'].includes(x.k)) return false;
  if (x.k === 'outs' || x.k === 'stay') return true;
  if (x.k === 'room') return Number.isInteger(x.v) && (x.v as number) >= 1;
  return typeof x.v === 'string' && x.v.trim() !== '';
};

describe('the stored value', () => {
  it('both readers say the same; an older reader leaves the column out', () => {
    const cases: [unknown, boolean][] = [
      [LICENCE, true],
      [own(keys.yes, { op: 'yes' }), true],
      [{ k: 'own', f: ' ', rule: { op: 'yes' } }, false],
      [{ k: 'own', f: 'x' }, false],
      [{ k: 'own', f: 'x', rule: { op: 'zzz' } }, false],
    ];
    for (const [val, ok] of cases) {
      expect(isValSrc(val)).toBe(ok);
      const def = readHkTable({ who: 'all', cols: [{ k: 'val', val }], rows: { by: 'rank' }, totals: {} });
      expect(!!def).toBe(ok);
    }
    expect(oldIsValSrc(LICENCE)).toBe(false);
  });
  it('the command keeps a column with such a value', () => {
    const s = run(s0, { t: 'setHkCols', cols: [], info: [{ name: 'Οδηγοί', val: LICENCE }] });
    expect(hkInfoColsOf(s.settings.lists)).toMatchObject([{ name: 'Οδηγοί', val: LICENCE }]);
  });
});

describe('the count', () => {
  it('choice, yes, number and date rules, soldiers and cadre', () => {
    expect(count(LICENCE)).toBe(2); // soldiers 1 and 3
    expect(count(own(keys.one, { op: 'any', v: ['Β'] }))).toBe(2); // soldier 2 and the cadre member
    expect(count(own(keys.yes, { op: 'yes' }))).toBe(1);
    expect(count(own(keys.yes, { op: 'no' }))).toBe(1);
    expect(count(own(keys.num, { op: 'min', a: '1,80' }))).toBe(3); // 1,85 1,92 and the cadre 1,80
    expect(count(own(keys.date, { op: 'past' }))).toBe(1);
    expect(count(own(keys.date, { op: 'next', n: 30 }))).toBe(1);
  });
  it('a field for one kind of person counts only that kind', () => {
    expect(count(own(keys.cad, { op: 'set' }))).toBe(1);
    expect(count(own(keys.sol, { op: 'empty' }))).toBe(6); // the six soldiers, not the cadre member
  });
  it('a renamed choice is followed', () => {
    const f = field(keys.one, s0);
    const s = run(s0, { t: 'saveOwnField', field: { ...f, items: ['Β', 'Γ1', 'Δ'], renames: { Γ: 'Γ1' } } });
    expect(count(LICENCE, s)).toBe(2);
    expect(hkValueName(LICENCE, s.settings, undefined, s)).toBe('Δίπλωμα: Γ1 ή Δ');
  });
  it('a rule with no answer and a field that is gone count nobody', () => {
    expect(count(own(keys.one, { op: 'any' }))).toBe(0);
    expect(count(own(keys.one, { op: 'any', v: [] }))).toBe(0);
    expect(count(LICENCE, hidden(keys.one))).toBe(0);
    expect(count({ k: 'own', f: 'nothing', rule: { op: 'empty' } })).toBe(0);
  });
  it('the words', () => {
    expect(hkValueName(LICENCE, s0.settings, undefined, s0)).toBe('Δίπλωμα: Γ ή Δ');
    expect(hkValueName(own(keys.one, { op: 'any' }), s0.settings, undefined, s0)).toBe('Δίπλωμα');
    expect(hkValueName(LICENCE, s0.settings)).toBe('Το πεδίο δεν υπάρχει πια');
  });
});

describe('the front page of the app’s ΗΚΑΙ', () => {
  const tpl = fs.readFileSync(path.join(__dirname, '..', 'templates', 'hkai.xlsx'));
  const withCol = (s: AppState) => run(s, { t: 'setHkCols', cols: [], info: [{ name: 'Οδηγοί', val: LICENCE }] });
  const paper = async (s: AppState) => {
    const r = await fillHkai(tpl, s, D);
    return { r, fr: await (await Workbook.open(r.data)).sheet(0) };
  };
  const column = (fr: Awaited<ReturnType<typeof paper>>['fr']) =>
    Array.from({ length: 22 }, (_, i) => i + 8).map((row) =>
      fr.formula('AB' + row) ? 0 : Number(fr.get('AB' + row) || 0),
    );

  it('writes the numbers; no total and «Διαθέσιμοι» change', async () => {
    const was = await paper(s0);
    const now = await paper(withCol(s0));
    expect(now.fr.get('AB6')).toBe('ΟΔΗΓΟΙ');
    expect(column(now.fr).reduce((a, n) => a + n, 0)).toBe(2);
    for (const ref of ['E22', 'E31', 'AA22', 'AA31']) expect(now.fr.formula(ref)).toBe(was.fr.formula(ref));
    expect(hkaiCounts(withCol(s0), D)).toEqual(hkaiCounts(s0, D));
    expect(now.r.warnings.join()).not.toContain('δεν υπάρχει πια');
  });
  it('a hidden field: empty cells and one warning', async () => {
    const s = run(withCol(s0), { t: 'saveOwnField', field: { ...field(keys.one, s0), hidden: true } });
    const now = await paper(s);
    expect(column(now.fr).reduce((a, n) => a + n, 0)).toBe(0);
    expect(now.r.warnings.filter((w) => w === GONE)).toHaveLength(1);
  });
});

describe('the table of a «Νέα ΗΚΑΙ»', () => {
  const def: HkTableDef = {
    word: 'ΗΚΑΙ',
    who: 'all',
    cols: [{ k: 'val', val: LICENCE, head: 'Οδηγοί' }],
    rows: { by: 'rank', hideEmpty: true },
    totals: { total: true },
  };
  const totalOf = (d: HkTableDef, s: AppState) => hkTableGrid(s, d, D).rows.at(-1)!.cells[1];

  it('counts in the grid and in the Excel; who = soldiers leaves the cadre out', async () => {
    expect(totalOf(def, s0)).toBe(2);
    const all: HkTableDef = { ...def, cols: [{ k: 'val', val: own(keys.one, { op: 'any', v: ['Β'] }) }] };
    expect(totalOf(all, s0)).toBe(2);
    expect(totalOf({ ...all, who: 'soldiers' }, s0)).toBe(1);

    const made = newHkReport(s0, def, { id: 'h1', name: 'Δοκιμή', day: D })!;
    const built = await buildTemplate(forBuild(made.build, made.form), 'blank');
    const form = { ...withBuilt(made.form, built, made.build), sigs: [] };
    const out = await fillReport(
      built.data,
      s0,
      form,
      rowsOf(s0, form, D).map((x) => x.id),
      D,
      {
        clock: { today: D, now: 12 * 60 },
      },
    );
    const wb = await Workbook.open(out.data);
    const g = await wb.values(wb.sheetNames()[0], 200, 10);
    expect(g.find((row) => row.includes('ΟΔΗΓΟΙ'))).toBeTruthy();
    expect(g.find((row) => row.includes('ΓΕΝΙΚΟ ΣΥΝΟΛΟ'))!.map(String)).toContain('2');
  });
  it('a hidden field is said by the check and by the warnings of the paper', () => {
    const s = hidden(keys.one);
    expect(totalOf(def, s)).toBeNull();
    expect(hkCheckLines(hkTableGrid(s, def, D)).warn).toContain(GONE);
    const made = newHkReport(s, def, { id: 'h2', name: 'Δοκιμή', day: D })!;
    const form = { ...made.form, cols: [{ f: 'col' }, { f: 'col' }, { f: 'col' }] } as never;
    expect(resolveHk(s, form, D).warnings).toContain(GONE);
    expect(hkCheckLines(hkTableGrid(s0, def, D)).warn).not.toContain(GONE);
  });
});
