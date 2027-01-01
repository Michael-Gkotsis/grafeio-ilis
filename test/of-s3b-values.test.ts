// The counts of «Πίνακας με αριθμούς» on own fields, their conditions under «Μόνο κάποιοι…», the sum and the mean, and
// the paper of a form with them.
import { describe, expect, it } from 'vitest';
import type { OwnCond, ValueTable, VFilter, VTerm } from '../src/core/model/reportTypes';
import { blankFill, metricFn } from '../src/core/reports/blankFill';
import { blankTags } from '../src/core/reports/blankTags';
import { metricByTag, metricGroups, metricOf } from '../src/core/reports/metricLookup';
import { metricsOf } from '../src/core/reports/metrics';
import { plainMetric, storedMetric } from '../src/core/reports/ownMark';
import { ownMetricsOf } from '../src/core/reports/ownMetrics';
import { evalTables, exprText, rowValue, valsMissing, valsWarnings, valueText } from '../src/core/reports/valueEval';
import { filterText } from '../src/core/reports/valueFilters';
import { cleanVals } from '../src/core/reports/valueOwn';
import { hasFilter } from '../src/core/reports/valueRows';
import { buildTemplate, fillReport } from '../src/main/reports';
import { Workbook } from '../src/main/xlsx';
import { metricShown } from '../src/renderer/shared/lib/formShown';
import { countOffered } from '../src/renderer/pages/reports/model/repShown';
import { withBuilt, type BuildOpts } from '../src/shared/reports';
import { D, form, run, world } from './support/of-s3a-world';

const AT = 8 * 60;
const fid = (k: string) => k.slice(3);
const own = (k: string, what: string) => 'own:' + fid(k) + ':' + what;
const T = (metric: string, filter?: VFilter, sign: '+' | '-' = '+'): VTerm => ({
  sign,
  metric: storedMetric(metric, filter),
  ...(filter ? { filter } : {}),
});
const setup = () => {
  const w = world();
  const val = (expr: VTerm[], d = D) => rowValue(w.s, d, AT, { label: 'x', expr });
  const cond = (k: string, rule: OwnCond['rule']): OwnCond => ({ k, rule });
  return { ...w, val, cond };
};

describe('the counts of each type', () => {
  it('has value / no value count the soldiers in strength and the active cadre', () => {
    const { keys, val } = setup();
    expect(val([T(own(keys.num, 'any'))])).toBe(4);
    expect(val([T(own(keys.num, 'none'))])).toBe(3);
    expect(val([T(own(keys.cad, 'any'))])).toBe(1);
    expect(val([T(own(keys.cad, 'none'))])).toBe(0);
    expect(val([T(own(keys.sol, 'none'))])).toBe(6);
  });
  it('yes / no, the choices of one and many, a past date on the day of the row', () => {
    const { s, keys, val } = setup();
    expect([val([T(own(keys.yes, 'yes'))]), val([T(own(keys.yes, 'no'))])]).toEqual([1, 1]);
    expect(val([T(own(keys.one, '=Β'))])).toBe(2);
    expect(val([T(own(keys.many, '=ΓΑΛΛΙΚΑ'))])).toBe(2);
    expect(val([T(own(keys.date, 'past'))])).toBe(1);
    expect(val([T(own(keys.date, 'past'))], '2027-01-11')).toBe(2);
    const vals: ValueTable[] = [
      {
        id: 'v',
        title: '',
        rows: [
          { label: 'a', expr: [T(own(keys.date, 'past'))] },
          { label: 'b', expr: [T(own(keys.date, 'past'))], day: '+1' },
        ],
      },
    ];
    expect(evalTables(s, '2027-01-10', AT, vals)[0].rows.map((r) => r.v)).toEqual([1, 2]);
  });
  it('minus, percent, and each person once for a field of both sides', () => {
    const { s, keys } = setup();
    expect(rowValue(s, D, AT, { label: '', expr: [T('str.all'), T(own(keys.num, 'any'), undefined, '-')] })).toBe(3);
    const pct = rowValue(s, D, AT, { label: '', expr: [T(own(keys.yes, 'yes'))], percentOf: [T('str.total')] });
    expect(pct).toBeCloseTo(1 / 6);
    expect(rowValue(s, D, AT, { label: '', expr: [T(own(keys.one, '=Β')), T(own(keys.one, 'any'))] })).toBe(4);
  });
  it('the sum and the mean, cut by the filter; nobody with a number is no number', () => {
    const { keys, val, cond, s } = setup();
    expect(val([T(own(keys.num, 'sum'))])).toBe(7.27);
    expect(val([T(own(keys.num, 'avg'))])).toBe(1.82);
    expect(val([T(own(keys.num, 'avg'), { who: 'soldiers' })])).toBe(1.82);
    expect(val([T(own(keys.num, 'sum'), { own: [cond(keys.one, { op: 'any', v: ['Β'] })] })])).toBe(3.5);
    const nobody: VFilter = { own: [cond(keys.text, { op: 'has', a: 'τένις' })] };
    expect(val([T(own(keys.num, 'avg'), nobody)])).toBe(null);
    expect(val([T(own(keys.num, 'sum'), nobody)])).toBe(null);
    expect(val([T('str.total'), T(own(keys.num, 'sum'), nobody)])).toBe(6);
    expect(val([T('str.total'), T(own(keys.num, 'avg'), nobody)])).toBe(null);
    expect(valueText(val([T(own(keys.num, 'avg'), nobody)]), 'int')).toBe('—');
    expect(
      rowValue(s, D, AT, { label: '', expr: [T('str.total')], percentOf: [T(own(keys.num, 'avg'), nobody)] }),
    ).toBe(null);
  });
});

describe('«Μόνο κάποιοι…» on own fields', () => {
  it('cuts any count of people with all its conditions and says them', () => {
    const { keys, val, cond, s } = setup();
    const f: VFilter = {
      own: [cond(keys.one, { op: 'any', v: ['Β', 'Γ'] }), cond(keys.yes, { op: 'yes' })],
    };
    expect(hasFilter(f)).toBe(true);
    expect(val([T('str.total', f)])).toBe(1);
    expect(val([T('str.all', { own: [f.own![0]] })])).toBe(3);
    expect(filterText(f, undefined, s)).toBe('Δίπλωμα: Β ή Γ, Κολυμβητής: ναι');
    expect(exprText(s, [T('str.total', f)])).toContain('(Δίπλωμα: Β ή Γ, Κολυμβητής: ναι)');
  });
  it('a hidden or deleted field lets nobody in and says so', () => {
    const { s, keys, cond } = setup();
    const field = s.ownFields!.find((x) => x.id === fid(keys.yes))!;
    const hidden = run(s, { t: 'saveOwnField', field: { ...field, hidden: true } });
    const f: VFilter = { own: [cond(keys.yes, { op: 'yes' })] };
    for (const st of [hidden, { ...s, ownFields: [] }]) {
      expect(rowValue(st, D, AT, { label: '', expr: [T('str.total', f)] })).toBe(0);
      expect(filterText(f, undefined, st)).toBe('Το πεδίο δεν υπάρχει πια');
    }
  });
  it('marks the id while there are conditions, and an older version would find no count', () => {
    const { s, cond, keys } = setup();
    const f: VFilter = { own: [cond(keys.yes, { op: 'yes' })] };
    expect(storedMetric('str.total', f)).toBe('+own:str.total');
    expect(storedMetric('+own:str.total', undefined)).toBe('str.total');
    expect(storedMetric('+own:str.total', f)).toBe('+own:str.total');
    expect(plainMetric('+own:' + own(keys.yes, 'yes'))).toBe(own(keys.yes, 'yes'));
    expect(metricsOf(s).some((m) => m.id === '+own:str.total')).toBe(false);
    expect(metricOf(s, '+own:str.total')?.id).toBe('str.total');
    expect(metricShown({ hide: [] }, '+own:str.total')).toBe(true);
  });
  it('a condition with no value yet is not saved, and the mark goes with the last one', () => {
    const { s, keys, cond } = setup();
    const ready = cond(keys.yes, { op: 'yes' });
    const half = cond(keys.one, { op: 'any' });
    const vals: ValueTable[] = [
      {
        id: 'v',
        title: '',
        rows: [
          { label: 'a', expr: [T('str.total', { own: [ready, half] })] },
          { label: 'b', expr: [T('str.total', { own: [half] })], percentOf: [T('str.total', { own: [half] })] },
          { label: 'c', expr: [T('str.total', { rank: 'ΣΤΡ', own: [half] })] },
        ],
      },
    ];
    const [a, b, c] = cleanVals(s, vals)[0].rows;
    expect(a.expr[0]).toEqual({ sign: '+', metric: '+own:str.total', filter: { own: [ready] } });
    expect(b.expr[0]).toEqual({ sign: '+', metric: 'str.total' });
    expect(b.percentOf![0]).toEqual({ sign: '+', metric: 'str.total' });
    expect(c.expr[0]).toEqual({ sign: '+', metric: 'str.total', filter: { rank: 'ΣΤΡ' } });
  });
});

describe('the list of counts', () => {
  it('without own fields it is as before; the catalogue of «Αναλύσεις» never gets them', () => {
    const { s } = setup();
    const bare = { ...s, ownFields: undefined };
    expect(metricGroups(bare).flatMap((g) => g.items)).toHaveLength(metricsOf(bare).length);
    expect(metricGroups(bare).map((g) => g.group)).not.toContain('Δικά μου πεδία');
    expect(ownMetricsOf(bare)).toEqual([]);
    expect(metricsOf(s).some((m) => m.id.startsWith('own:'))).toBe(false);
  });
  it('the group is last; a deleted, hidden or gone id is missing; a renamed choice still counts', () => {
    const { s, keys, val } = setup();
    expect(metricGroups(s).at(-1)?.group).toBe('Δικά μου πεδία');
    const field = s.ownFields!.find((x) => x.id === fid(keys.one))!;
    const renamed = run(s, {
      t: 'saveOwnField',
      field: { ...field, items: ['Β1', 'Γ', 'Δ'], renames: { Β: 'Β1' } },
    });
    const old = own(keys.one, '=Β');
    expect(rowValue(renamed, D, AT, { label: '', expr: [T(old)] })).toBe(2);
    expect(metricOf(renamed, old)?.label).toBe('Δίπλωμα: Β1');
    const gone: ValueTable[] = [
      { id: 'v', title: '', rows: [{ label: '', expr: [T('own:nope:any'), T(own(keys.one, '=Ω'))] }] },
    ];
    expect(valsMissing(s, gone)).toEqual(['own:nope:any', own(keys.one, '=Ω')]);
    expect(valsWarnings(s, gone)).toHaveLength(1);
    expect(valsWarnings(s, gone)[0]).not.toContain('own:');
    const hidden = run(s, { t: 'saveOwnField', field: { ...field, hidden: true } });
    expect(metricOf(hidden, old)).toBeUndefined();
    expect(val([T(old)])).toBe(2);
  });
  it('a hidden choice nobody holds is not offered; a closed side takes its fields out of the list', () => {
    const { s, keys } = setup();
    const field = s.ownFields!.find((x) => x.id === fid(keys.one))!;
    const off = run(s, {
      t: 'saveOwnField',
      field: { ...field, items: ['Β', 'Γ', 'Δ', 'Ε'], off: ['Ε', 'Δ'] },
    });
    const offered = (what: string, st = off, hide: string[] = []) =>
      countOffered({ hide }, metricOf(st, own(keys.one, what))!);
    expect([offered('=Δ'), offered('=Ε')]).toEqual([true, false]);
    const noCadre = { hide: ['cadre'] };
    expect(countOffered(noCadre, metricOf(s, own(keys.cad, 'any'))!)).toBe(false);
    expect(countOffered(noCadre, metricOf(s, own(keys.sol, 'any'))!)).toBe(true);
  });
  it('a label of the catalogue wins a tag; a tag of a field gives the number, or «—»', () => {
    const { s, keys } = setup();
    expect(metricByTag(s, 'Παρόντες')?.id).toBe('str.present');
    expect(metricByTag(s, 'Κολυμβητής Ναι')?.id).toBe(own(keys.yes, 'yes'));
    const mv = metricFn(s, D, () => AT);
    const tags = blankTags(s, {}, [], mv, () => null);
    expect(blankFill('{ΚΟΛΥΜΒΗΤΗΣ ΝΑΙ}', tags).v).toBe(1);
    expect(blankFill('{ΥΨΟΣ ΜΕΣΟΣ ΟΡΟΣ}', tags).v).toBe(1.82);
    const empty = { ...s, ownFields: s.ownFields!.map((f) => ({ ...f, vals: {} })) };
    const none = blankTags(
      empty,
      {},
      [],
      metricFn(empty, D, () => AT),
      () => null,
    );
    expect(blankFill('{ΥΨΟΣ ΜΕΣΟΣ ΟΡΟΣ}', none).v).toBe('—');
  });
});

describe('the paper', () => {
  it('the Excel of a form writes the numbers of the counts on own fields', async () => {
    const { s, keys, cond } = setup();
    const o: BuildOpts = {
      title: 'Δοκιμή',
      head: false,
      date: false,
      sig: 'none',
      land: false,
      sz: 11,
      fill: 'none',
      cols: [{ f: 'name', h: 'ΟΝΟΜΑ', w: 'auto' }],
    };
    const vals: ValueTable[] = [
      {
        id: 'v',
        title: 'ΑΡΙΘΜΟΙ',
        rows: [
          { label: 'Κολυμβητές', expr: [T(own(keys.yes, 'yes'))] },
          { label: 'Άθροισμα', expr: [T(own(keys.num, 'sum'))] },
          { label: 'Μόνο Β', expr: [T('str.total', { own: [cond(keys.one, { op: 'any', v: ['Β'] })] })] },
          { label: 'Μέσος', expr: [T(own(keys.num, 'avg'), { own: [cond(keys.text, { op: 'has', a: 'τένις' })] })] },
        ],
      },
    ];
    const b = await buildTemplate(o, 'people');
    const r = withBuilt(form({ vals, at: 'hkai' }), b, o);
    const out = await fillReport(b.data, s, r, [1, 2], D, { clock: { today: D, now: AT } });
    const grid = (await (await Workbook.open(out.data)).values(0, 20, 8)) as unknown[][];
    const last = (label: string) =>
      grid
        .find((row) => row.includes(label))!
        .filter((x) => x != null)
        .at(-1);
    expect(['ΚΟΛΥΜΒΗΤΕΣ', 'ΑΘΡΟΙΣΜΑ', 'ΜΟΝΟ Β', 'ΜΕΣΟΣ'].map(last)).toEqual([1, 7.27, 1, '—']);
    expect(out.warnings).toEqual([]);
  });
});
