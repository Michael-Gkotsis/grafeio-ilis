// A table of offices with offices below them: each line is its whole subtree, made like «Σύνολο».
import { describe, expect, it } from 'vitest';
import {
  comparedDef,
  mergeAnswers,
  officeDef,
  officesUnder,
  onlyLabel,
  orderOffices,
  runTable,
  checkedPlan,
  textsOf,
  treeAnswers,
  type OfficePart,
  type TableAnswer,
  type TableDef,
} from '../src/core/tableview';
import { benchState } from '../bench/state';

const TODAY = '2026-12-10';
const WHEN = { today: TODAY, now: 600 };
const period = { from: TODAY, to: TODAY, ref: TODAY };
const company = { level: 'company' as const };
/** Two units of three companies each; the first company has one platoon. */
const OFFICES: { id: string; name: string; up?: string; level: 'company' | 'unit'; tier?: number }[] = [
  { id: 'u1', name: '501 Τάγμα', level: 'unit' },
  { id: 'c11', name: '1ος Λόχος', up: 'u1', ...company },
  { id: 'd111', name: '1η Διμοιρία', up: 'c11', ...company, tier: 20 },
  { id: 'c12', name: '2ος Λόχος', up: 'u1', ...company },
  { id: 'c13', name: '3ος Λόχος', up: 'u1', ...company },
  { id: 'u2', name: '502 Τάγμα', level: 'unit' },
  { id: 'c21', name: '1ος Λόχος', up: 'u2', ...company },
  { id: 'c22', name: '2ος Λόχος', up: 'u2', ...company },
  { id: 'c23', name: '3ος Λόχος', up: 'u2', ...company },
];
const states = new Map(OFFICES.map((o, i) => [o.id, benchState({ n: 8 + i, days: 30, fut: 0, end: TODAY })]));
const own = states.get('u1')!;

const partsOf = (def: TableDef, list = OFFICES): OfficePart[] =>
  list.map((o) => {
    const r = runTable(states.get(o.id)!, officeDef({ ...def, ends: ['total'] }, o.id), WHEN);
    if (!r.ok) throw new Error(r.error);
    return {
      id: o.id,
      name: o.name,
      plain: o.name,
      office: { level: o.level, tier: o.tier },
      day: null,
      answer: r,
      ...(o.up ? { up: o.up } : {}),
    };
  });

const OFF: TableDef = { v: 1, row: { by: 'office' }, cols: ['str.total', 'pd.per'], period: { k: 'month' } };
const answer = (def: TableDef, list = OFFICES, rooted = false): TableAnswer =>
  treeAnswers(def, textsOf(own, def), partsOf(def, list), period, rooted);
const line = (a: TableAnswer, key: string) => a.rows.find((r) => r.key === key)!;
const alone = (id: string, def = OFF) => partsOf(def).find((p) => p.id === id)!.answer!;
const total = (ids: string[], at = 0) => ids.reduce((t, id) => t + (alone(id).rows[0].cells[at] as number), 0);
const ratio = (ids: string[]) => {
  const [n, d] = ids.reduce(
    (t, id) => [t[0] + alone(id).ratios!['pd.per'][0], t[1] + alone(id).ratios!['pd.per'][1]],
    [0, 0],
  );
  return n / d;
};
const U1 = ['u1', 'c11', 'd111', 'c12', 'c13'];
const U2 = ['u2', 'c21', 'c22', 'c23'];

describe('a tree of offices', () => {
  const a = answer(OFF);
  it('one line for each direct office with its whole subtree; its parts under it', () => {
    expect(a.rows.map((r) => [r.key, r.depth ?? 0, r.up ?? '', !!r.opens])).toEqual([
      ['u1', 0, '', true],
      ['only:u1', 1, 'u1', false],
      ['c11', 1, 'u1', true],
      ['only:c11', 2, 'c11', false],
      ['d111', 2, 'c11', false],
      ['c12', 1, 'u1', false],
      ['c13', 1, 'u1', false],
      ['u2', 0, '', true],
      ['only:u2', 1, 'u2', false],
      ['c21', 1, 'u2', false],
      ['c22', 1, 'u2', false],
      ['c23', 1, 'u2', false],
    ]);
    expect(line(a, 'only:u1').label).toBe('Μόνο το Τάγμα');
    expect(line(a, 'only:c11').label).toBe('Μόνο ο Λόχος');
    expect(a.officeWords).toEqual(['μονάδα', 'μονάδες']);
  });
  it('counts add over the subtree and a ratio is made again from the people', () => {
    expect(line(a, 'u1').cells[0]).toBe(total(U1));
    expect(line(a, 'c11').cells[0]).toBe(total(['c11', 'd111']));
    expect(line(a, 'only:u1').cells[0]).toBe(total(['u1']));
    expect(line(a, 'u1').cells[1]).toBeCloseTo(ratio(U1), 10);
    expect(line(a, 'c11').cells[1]).toBeCloseTo(ratio(['c11', 'd111']), 10);
    expect(line(a, 'u1').n).toBe(total(U1));
  });
  it('the closing lines count the first level only', () => {
    const b = answer({ ...OFF, ends: ['total', 'max'] });
    expect(b.ends[0].cells[0]).toBe(total([...U1, ...U2]));
    expect(b.ends[0].cells[1]).toBeCloseTo(ratio([...U1, ...U2]), 10);
    expect(b.ends[1].cells[0]).toBe(Math.max(total(U1), total(U2)));
  });
  it('filters and sorting work on the first level; the parts follow their line, sorted inside it', () => {
    const b = answer({ ...OFF, sort: { col: 'str.total', dir: 'down' }, hide: ['u1'] });
    expect(b.rows.map((r) => r.key)).toEqual(['u2', 'only:u2', 'c23', 'c22', 'c21']);
    expect(b.shown).toEqual({ n: 1, of: 2, hidden: 1 });
    expect(b.ends[0].cells[0]).toBe(total(U2));
    const c = answer({ ...OFF, rows: [[{ f: 'str.total', op: 'min', v: total(U1) + 1 }]] } as TableDef);
    expect(c.rows.filter((r) => !r.depth).map((r) => r.key)).toEqual(['u2']);
  });
  it('the chosen office of «… · όλο» comes first as «Μόνο …»', () => {
    const b = answer(OFF, OFFICES.slice(0, 5), true);
    expect(b.rows.filter((r) => !r.depth).map((r) => r.label)).toEqual([
      'Μόνο το Τάγμα',
      '1ος Λόχος',
      '2ος Λόχος',
      '3ος Λόχος',
    ]);
    expect(line(b, 'only:u1').cells[0]).toBe(total(['u1']));
    expect(b.ends[0].cells[0]).toBe(total(U1));
  });
  it('a compared office with offices below is its whole line', () => {
    const def: TableDef = { ...OFF, cmp: { by: 'office', ids: ['c11', 'u2'] } };
    const r = orderOffices(def, answer(comparedDef(def)));
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((x) => [x.key, x.depth, x.opens, x.cells[0]])).toEqual([
      ['c11', undefined, undefined, total(['c11', 'd111'])],
      ['u2', undefined, undefined, total(U2)],
    ]);
  });
  it('an own column is made on the numbers of each line', () => {
    const def: TableDef = {
      ...OFF,
      cols: ['str.total', 'str.present', 'own:p'],
      own: [
        {
          id: 'own:p',
          name: 'Ποσοστό παρόντων',
          kind: 'pct',
          f: {
            t: 'op' as const,
            op: 'div' as const,
            a: { t: 'col' as const, id: 'str.present' },
            b: { t: 'col' as const, id: 'str.total' },
          },
          show: 'pct',
          dec: 1,
          end: 'same',
          say: '',
        },
      ],
    };
    const plan = checkedPlan(def, () => textsOf(own, def), true);
    if (!plan.ok) throw new Error(plan.error);
    const b = plan.finish(answer(plan.base));
    if (!b.ok) throw new Error(b.error);
    expect(b.rows.map((r) => r.key)).toEqual(a.rows.map((r) => r.key));
    const u1 = line(b, 'c11').cells as number[];
    expect(u1[2]).toBeCloseTo((u1[1] / u1[0]) * 100, 10);
  });
  it('an own row of a line and one of its parts says it counts twice', () => {
    const row = (keys: [string, string]) => ({
      id: 'row:a',
      name: 'Μαζί',
      kind: 'sum' as const,
      f: {
        t: 'op' as const,
        op: 'plus' as const,
        a: { t: 'col' as const, id: keys[0] },
        b: { t: 'col' as const, id: keys[1] },
      },
    });
    const ownRowsOf = (keys: [string, string]) => {
      const def: TableDef = { ...OFF, ownRows: [row(keys)] };
      const plan = checkedPlan(def, () => textsOf(own, def), true);
      if (!plan.ok) throw new Error(plan.error);
      const r = plan.finish(answer(plan.base));
      if (!r.ok) throw new Error(r.error);
      return r.ownRows![0];
    };
    expect(ownRowsOf(['u1', 'd111']).overlap).toBe(true);
    expect(ownRowsOf(['c11', 'only:c11']).overlap).toBe(true);
    expect(ownRowsOf(['c11', 'c12']).overlap).toBeUndefined();
    expect(ownRowsOf(['c11', 'c12']).cells[0]).toBe(total(['c11', 'd111', 'c12']));
  });
  it('with no office two steps down the answer is the plain one', () => {
    const flat = OFFICES.filter((o) => !o.up);
    const parts = partsOf(OFF, flat);
    expect(treeAnswers(OFF, textsOf(own, OFF), parts, period, false)).toEqual(
      mergeAnswers(OFF, textsOf(own, OFF), parts, period),
    );
  });
  it('the offices of a line, and the words of «Μόνο …»', () => {
    expect(officesUnder(OFFICES, 'c11')).toEqual(['c11', 'd111']);
    expect(officesUnder(OFFICES, 'only:c11')).toEqual(['c11']);
    expect(officesUnder(OFFICES, 'zz')).toEqual([]);
    expect(onlyLabel('2η Διμοιρία')).toBe('Μόνο η Διμοιρία');
    expect(onlyLabel('Γραφείο Ναυτών')).toBe('Γραφείο Ναυτών (μόνο αυτό)');
  });
});

describe('the own office above a tree', () => {
  const mine: OfficePart = { ...partsOf(OFF)[0], id: 'me', name: 'Μεραρχία', plain: 'Μεραρχία', self: true, office: { level: 'brigade' } };
  const a = treeAnswers(OFF, textsOf(own, OFF), [mine, ...partsOf(OFF)], period);
  it('is one line first, counts in «Σύνολο» and does not change the noun', () => {
    expect(a.rows[0]).toMatchObject({ key: 'me', label: 'Μεραρχία', self: true });
    expect(a.rows[0].opens).toBeUndefined();
    expect(a.rows.slice(1)).toEqual(answer(OFF).rows);
    expect(a.officeWords).toEqual(['μονάδα', 'μονάδες']);
    expect(a.ends[0].cells[0]).toBe((answer(OFF).ends[0].cells[0] as number) + (mine.answer!.rows[0].cells[0] as number));
  });
});
