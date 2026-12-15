// L25.11: own formulas of «Αναλύσεις»: the term reader, the numbers of a formula over several sources, own fields
// for each person, the words, «Όλη η Μονάδα», and the storage (reader, commands, undo).
//
// Purpose: limits and bad input of `readTerm`; ÷0 and null give the `none` mask, never 0; the totals are the tree on the
//   rows of the total (not the sum of the cells); joins of 2 and 3 sources by room and by day; `avg` and `diffFrom`;
//   `days`; a per-person field used by another source; filters that a leaf source does not have; the words;
//   `runQueryEach`; `readQuery` / `readDefs` / `saveDef` and one undo.
// Does NOT: the seeded comparison with a slow evaluator (analytics-formula-property.test.ts) or the time
//   (analytics-formula-perf.test.ts).
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply } from '../src/shared/commands';
import { formulaOf, ownFieldOf, readDefs, type OwnFieldDef } from '../src/core/analytics/defs';
import { MAX_DEPTH, MAX_LEAVES, MAX_NODES, readFormula, readOwn, readTerm } from '../src/core/analytics/formulaShape';
import { combinesText, termSources, termWords } from '../src/core/analytics/formulaText';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import { runQueryEach, type EachPart } from '../src/core/analytics/queryEach';
import { readQuery } from '../src/core/analytics/saved';
import type { OwnField, Query, Result, Table, Term } from '../src/core/analytics/types';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Person } from '../src/core/model/person';
import type { Status } from '../src/core/model/status';
import { postsOf } from '../src/core/duty/posts';
import { Store } from '../src/main/db';

const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const person = (id: number, o: Partial<Person> = {}): Person => ({
  id,
  rank: 'ΣΤΡ',
  spec: '',
  last: 'ΕΠΩΝΥΜΟ' + id,
  first: 'ΟΝΟΜΑ',
  father: 'ΠΑΤΕΡΑΣ',
  asm: '10000' + id,
  phone: '690000000' + id,
  room: 1,
  si: 'Ι1',
  post: null,
  role: null,
  essos: '2026 Γ΄',
  attached: false,
  active: true,
  notes: '',
  ...o,
});
const status = (
  id: string,
  pid: number,
  type: Status['type'],
  from: string,
  to: string,
  o: Partial<Status> = {},
): Status => ({
  id,
  pid,
  type,
  from,
  to,
  ...o,
});
const R = { from: '2026-12-01', to: '2026-12-31' };

/** 6 soldiers (one out of the strength, one with no room), statuses, duties on a week, two requests. */
function world(): AppState {
  const s = emptyState();
  s.people = [
    person(1, { room: 1, monthMax: 4, weapon: '123' }),
    person(2, { room: 1, si: 'Ι3 ΧΩΡΙΣ ΟΠΛΟ', monthMax: 2 }),
    person(3, { room: 2, rank: 'ΔΝΕΑΣ', monthMax: 6 }),
    person(4, { room: 2, post: 'ΚΨΜ' }),
    person(5, { room: null, sub: '2ος Λόχος' }),
    person(6, { room: 3, active: false }),
  ];
  s.statuses = [
    status('a', 1, 'LEAVE', '2026-12-01', '2026-12-05', { kind: 'Κανονική' }),
    status('b', 2, 'LEAVE', '2026-11-28', '2026-12-02', { kind: 'Ειδική' }),
    status('c', 3, 'EY', '2026-12-10', '2026-12-12'),
    status('d', 1, 'PUN', '2026-12-20', '2026-12-22', { kind: 'Κράτηση' }),
    status('e', 4, 'OUT', '2026-12-04', '2026-12-04'),
    status('f', 5, 'DN', '2026-12-05', '2026-12-05'),
    status('g', 3, 'LEAVE', '2026-10-01', '2026-10-03'),
    status('h', 4, 'NOS', '2026-12-30', '2027-01-03'),
  ];
  const seats = postsOf(s.settings).map((p) => p.k);
  // Mon 7/12 … Sun 13/12: seat 0 is filled each day, seat 1 only on Monday and Sunday
  for (const [i, d] of [
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-13',
  ].entries()) {
    s.guards[d] = { [seats[0]]: [1, 2, 3, 4, 1, 2, 3][i] };
    if (i === 0 || i === 6) s.guards[d][seats[1]] = 5;
  }
  s.requests = [
    {
      id: 'r1',
      pid: 1,
      date: '2026-12-03',
      text: 'x',
      decision: 'ok',
      decided: '2026-12-04',
      leave: { type: 'LEAVE', from: '2026-12-10', to: '2026-12-12' },
    },
    { id: 'r2', pid: 2, date: '2026-12-09', text: 'y' },
  ];
  return s;
}

const ok = (r: Result): Table => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const fail = (r: Result): string => {
  if (r.ok) throw new Error('expected an error');
  return r.error;
};
type Leaf = Extract<Term, { t: 'leaf' }>;
const leaf = (source: Leaf['source'], measure: Leaf['measure'] = { kind: 'count' }, only?: Leaf['only']): Term => ({
  t: 'leaf',
  source,
  measure,
  ...(only ? { only } : {}),
});
const op = (o: Extract<Term, { t: 'op' }>['op'], a: Term, b: Term): Term => ({ t: 'op', op: o, a, b });
const num = (v: number): Term => ({ t: 'num', v });
const FILLED: Leaf['only'] = [{ op: 'is', field: 'filled', value: true }];
const duties = leaf('duties', { kind: 'count' }, FILLED);
const people = leaf('people');
const fq = (expr: Term, o: Partial<Query> = {}): Query => ({
  source: 'duties',
  range: R,
  measure: { kind: 'formula', expr },
  ...o,
});
const formula = (expr: Term, o: Partial<Query> = {}): Table => ok(runQuery(world(), fq(expr, o)));
const BY_ROOM = [{ field: 'room' }];

describe('the reader of a term', () => {
  it('keeps a good tree and drops unknown properties', () => {
    const t = readTerm({ ...op('pctOf', duties, people), junk: 1 });
    expect(t).toEqual(op('pctOf', duties, people));
    expect(readTerm({ t: 'days' })).toEqual({ t: 'days' });
  });
  it('refuses bad shapes and never throws', () => {
    for (const x of [
      null,
      7,
      'x',
      [],
      {},
      { t: 'nope' },
      { t: 'num', v: Infinity },
      { t: 'num', v: 2e6 },
      { t: 'num', v: '3' },
      { t: 'op', op: 'pow', a: num(1), b: num(1) },
      { t: 'op', op: 'plus', a: num(1) },
      { t: 'leaf', source: 'nowhere', measure: { kind: 'count' } },
      { t: 'leaf', source: 'people', measure: { kind: 'sum' } },
      { t: 'leaf', source: 'people', measure: { kind: 'count' }, only: 'x' },
      { t: 'leaf', source: 'people', measure: { kind: 'count' }, only: [{ op: 'is' }] },
      { t: 'avg' },
    ])
      expect(readTerm(x)).toBeNull();
  });
  it('limits depth, nodes, leaves and filters', () => {
    let deep: Term = num(1);
    for (let i = 1; i < MAX_DEPTH; i++) deep = { t: 'avg', of: deep };
    expect(readTerm(deep)).not.toBeNull();
    expect(readTerm({ t: 'avg', of: deep })).toBeNull();
    const many = (n: number): Term => Array.from({ length: n }, () => num(1)).reduce((a, b) => op('plus', a, b));
    expect(readTerm(many(Math.floor((MAX_NODES + 1) / 2)))).not.toBeNull(); // 6 numbers = 11 nodes
    expect(readTerm(many(MAX_NODES))).toBeNull();
    const leaves = (n: number): Term => Array.from({ length: n }, () => people).reduce((a, b) => op('plus', a, b));
    expect(readTerm(leaves(MAX_LEAVES))).not.toBeNull();
    expect(readTerm(leaves(MAX_LEAVES + 1))).toBeNull();
    const only = (n: number) => Array.from({ length: n }, () => ({ op: 'is', field: 'room', value: 1 }));
    expect(readTerm({ ...people, only: only(5) })).not.toBeNull();
    expect(readTerm({ ...people, only: only(6) })).toBeNull();
  });
  it('reads a formula measure and own fields; limits the label and the list', () => {
    expect(readFormula({ kind: 'formula', expr: people, label: 'x'.repeat(81) })).toEqual({
      kind: 'formula',
      expr: people,
    });
    expect(readFormula({ kind: 'formula', expr: { t: 'x' } })).toBeNull();
    const f = (key: string) => ({ key, label: 'Πεδίο', expr: people });
    expect(readOwn([f('f:a-1')])).toEqual([f('f:a-1')]);
    for (const bad of ['a', 'f:', 'f:A', 'f:' + 'a'.repeat(41), 'f:a b']) expect(readOwn([f(bad)])).toBeNull();
    expect(readOwn([f('f:a'), f('f:a')])).toBeNull();
    expect(readOwn(Array.from({ length: 7 }, (_, i) => f('f:k' + i)))).toBeNull();
    expect(readOwn(undefined)).toEqual([]);
    expect(readOwn([{ key: 'f:a', label: '', expr: people }])).toBeNull();
  });
});

describe('a formula over several sources', () => {
  it('divides duties by people by room: the total is the tree on the total rows, not the sum of the cells', () => {
    const t = formula(op('div', duties, people), { by: BY_ROOM });
    expect(t.rows.map((k) => k.label)).toEqual(['Θ1', 'Θ2', '—']);
    expect(t.cells.flat()).toEqual([2, 1.5, 2]);
    expect(t.total).toBe(1.8); // 9 duties ÷ 5 people
    expect(t.total).not.toBe(t.cells.flat().reduce((a, b) => a + b, 0));
    expect(t.rowTotals).toEqual([2, 1.5, 2]);
    expect(t.none?.total).toBe(false);
  });
  it('percent has one decimal, anything else two; rounding is at the end only', () => {
    expect(formula(op('pctOf', duties, people), { by: BY_ROOM }).cells.flat()).toEqual([200, 150, 200]);
    expect(formula(op('pctOf', duties, people)).total).toBe(180);
    expect(formula(op('div', leaf('duties', { kind: 'count' }, FILLED), num(7))).total).toBe(1.29); // 9 ÷ 7
    const one = op('minus', people, num(4)); // 5 − 4 = 1
    expect(formula(op('pctOf', one, num(3))).total).toBe(33.3);
    expect(formula(op('times', op('div', one, num(3)), num(3))).total).toBe(1); // 1/3 × 3, not 0.33 × 3
  });
  it('lists the ids and the people of a cell from every leaf', () => {
    const t = formula(op('plus', duties, people), { by: BY_ROOM });
    expect(t.cells.flat()).toEqual([6, 5, 3]);
    expect(t.who[0].flat().sort()).toEqual(['p:1', 'p:2']);
    expect(t.ids[0][0].length).toBe(4 + 2);
  });
  it('joins three sources by room', () => {
    const t = formula(op('div', op('plus', duties, leaf('status', { kind: 'count' })), people), { by: BY_ROOM });
    const st = ok(runQuery(world(), { source: 'status', range: R, measure: { kind: 'count' }, by: BY_ROOM }));
    const sIn = (label: string) => st.cells[st.rows.findIndex((k) => k.label === label)]?.[0] ?? 0;
    expect(t.cells[0][0]).toBe((4 + sIn('Θ1')) / 2);
    expect(t.cells[1][0]).toBe((3 + sIn('Θ2')) / 2);
  });
  it('joins two day sources by day with the union of the days', () => {
    const t = formula(op('plus', duties, leaf('exits')), { by: [{ field: 'day', by: 'day' }] });
    const d = ok(
      runQuery(world(), {
        source: 'duties',
        range: R,
        filters: FILLED,
        measure: { kind: 'count' },
        by: [{ field: 'day', by: 'day' }],
      }),
    );
    const e = ok(
      runQuery(world(), { source: 'exits', range: R, measure: { kind: 'count' }, by: [{ field: 'day', by: 'day' }] }),
    );
    const days = new Set([...d.rows, ...e.rows].map((k) => k.key));
    expect(t.rows.map((k) => k.key)).toEqual([...days].sort());
    const at = (x: Table, key: string) => x.cells[x.rows.findIndex((k) => k.key === key)]?.[0] ?? 0;
    for (const [i, k] of t.rows.entries()) expect(t.cells[i][0]).toBe(at(d, k.key) + at(e, k.key));
  });
  it('works with two groups (rows × columns)', () => {
    const t = formula(op('div', duties, people), { by: [{ field: 'room' }, { field: 'si' }] });
    expect(t.rows.length).toBe(3);
    expect(t.cols.length).toBe(2);
    expect(t.cells[0][0]).toBe(2); // room 1, Ι1: one man with 2 duties
    expect(t.cells[0][1]).toBe(2); // room 1, Ι3: one man with 2 duties
  });
  it('the days of the range', () => {
    const days = op('plus', { t: 'days' }, op('minus', people, people)); // a formula needs a source: people − people = 0
    expect(formula(days).total).toBe(31);
    expect(formula(op('div', people, { t: 'days' })).total).toBe(Math.round((5 / 31) * 100) / 100);
    expect(formula(days, { by: BY_ROOM }).cells.flat()).toEqual([31, 31, 31]);
  });
});

describe('no value', () => {
  it('a division by 0 is none, shown as 0 in the number and true in the mask; never a real 0', () => {
    const noOne = leaf('people', { kind: 'count' }, [{ op: 'is', field: 'room', value: 99 }]);
    const t = formula(op('div', duties, noOne), { by: BY_ROOM });
    expect(t.cells.flat()).toEqual([0, 0, 0]);
    expect(t.none?.cells.flat()).toEqual([true, true, true]);
    expect(t.none?.total).toBe(true);
    expect(t.none?.rowTotals).toEqual([true, true, true]);
    // 0 ÷ 5 is a real zero
    const z = formula(op('div', leaf('duties', { kind: 'count' }, [{ op: 'is', field: 'room', value: 99 }]), people));
    expect(z.none?.total).toBe(false);
    expect(z.total).toBe(0);
  });
  it('none goes through every calculation', () => {
    const noOne = leaf('people', { kind: 'count' }, [{ op: 'is', field: 'room', value: 99 }]);
    const bad = op('div', duties, noOne);
    for (const o of ['plus', 'minus', 'times', 'div', 'pctOf', 'diffFrom'] as const) {
      const t = formula(op(o, bad, num(2)));
      expect(t.none?.total, o).toBe(true);
      expect(formula(op(o, num(2), bad)).none?.total, o).toBe(true);
    }
  });
  it('a mean, min, max or median of nothing is none; a count or a sum of nothing is 0', () => {
    const nothing = [{ op: 'is' as const, field: 'type', value: 'ΔΕΝ ΥΠΑΡΧΕΙ' }];
    for (const kind of ['mean', 'min', 'max', 'median'] as const)
      expect(formula(leaf('status', { kind, field: 'days' }, nothing)).none?.total, kind).toBe(true);
    for (const m of [{ kind: 'count' }, { kind: 'sum', field: 'days' }, { kind: 'distinct', field: 'type' }] as const) {
      const t = formula(leaf('status', m, nothing));
      expect(t.none?.total).toBe(false);
      expect(t.total).toBe(0);
    }
  });
});

describe('the mean over the groups', () => {
  it('«διαφορά από μ.ό.»: each cell minus the mean of the cells, the total minus the mean of the row totals', () => {
    const t = formula(op('diffFrom', duties, { t: 'avg', of: duties }), { by: BY_ROOM });
    expect(t.cells.flat()).toEqual([1, 0, -1]); // 4, 3, 2 against 3
    expect(t.rowTotals).toEqual([1, 0, -1]);
    expect(t.total).toBe(6); // 9 − mean(4, 3, 2)
  });
  it('the mean of a cell is over the rows of its column; with no group it is the value itself', () => {
    const t = formula({ t: 'avg', of: duties }, { by: [{ field: 'room' }, { field: 'si' }] });
    const col0 = [t.cells[0][0], t.cells[1][0], t.cells[2][0]];
    expect(new Set(col0).size).toBe(1);
    expect(formula({ t: 'avg', of: duties }).total).toBe(9);
  });
  it('a group with no value is left out of the mean', () => {
    const odd = op('div', duties, leaf('people', { kind: 'count' }, [{ op: 'isNot', field: 'room', value: 2 }]));
    const t = formula({ t: 'avg', of: odd }, { by: BY_ROOM });
    expect(t.none?.cells.flat()).toEqual([false, false, false]); // room 2 has no people: its cell is none, the others have a mean
    expect(t.cells[0][0]).toBe(2); // (4 ÷ 2 and 2 ÷ 1 are values; room 2 gave none) → mean 2
  });
});

describe('the checks', () => {
  it('a filter or a group must exist in every leaf source, with its name in the sentence', () => {
    const e = fail(
      runQuery(world(), fq(op('div', duties, people), { filters: [{ op: 'is', field: 'service', value: 'x' }] })),
    );
    expect(e).toContain('service');
    expect(e).toContain('Στρατιώτες');
    expect(fail(runQuery(world(), fq(op('div', duties, people), { by: [{ field: 'seat' }] })))).toContain('Στρατιώτες');
    expect(checkQuery(fq(op('div', duties, people), { by: [{ field: 'seat' }] }))).toContain('Στρατιώτες');
    expect(checkQuery(fq(op('div', duties, people), { by: BY_ROOM }))).toBeNull();
  });
  it('a group of another type in two sources is refused', () => {
    expect(checkQuery(fq(op('plus', leaf('status'), leaf('exits')), { by: [{ field: 'from' }] }))).toBeTruthy();
  });
  it('checks leaf measures and bad trees without running', () => {
    expect(checkQuery(fq(leaf('people', { kind: 'sum', field: 'rank' })))).toContain('αριθμητικό');
    expect(checkQuery(fq(leaf('people', { kind: 'sum', field: 'nope' })))).toContain('nope');
    expect(checkQuery(fq({ t: 'num', v: 3 }))).toContain('τουλάχιστον');
    expect(checkQuery(fq({ t: 'bad' } as unknown as Term))).toContain('Ο τύπος');
    expect(checkQuery(fq(leaf('metrics', { kind: 'sum', field: 'value' })))).toBeTruthy(); // a metric leaf must name its metrics
  });
  it('a leaf may not use an own field; a formula question takes no own fields', () => {
    expect(checkQuery(fq(leaf('people', { kind: 'sum', field: 'f:x' })))).toContain('δικά σου πεδία');
    expect(checkQuery(fq(people, { own: [{ key: 'f:x', label: 'X', expr: people }] }))).toContain('δικά σου');
  });
  it('a metric leaf asks only its metrics', () => {
    const m = (id: string) =>
      leaf('metrics', { kind: 'sum', field: 'value' }, [{ op: 'is', field: 'metricId', value: id }]);
    const t = ok(
      runQuery(world(), {
        source: 'metrics',
        range: { from: R.from, to: R.from },
        measure: { kind: 'formula', expr: op('minus', m('str.total'), m('str.away')) },
      }),
    );
    const one = (id: string) =>
      ok(
        runQuery(world(), {
          source: 'metrics',
          range: { from: R.from, to: R.from },
          filters: [{ op: 'is', field: 'metricId', value: id }],
          measure: { kind: 'sum', field: 'value' },
        }),
      ).total;
    expect(t.total).toBe(one('str.total') - one('str.away'));
  });
});

describe('own fields for each person', () => {
  const PER: Term = op(
    'times',
    op(
      'div',
      duties,
      op(
        'minus',
        { t: 'days' },
        leaf('status', { kind: 'sum', field: 'days' }, [
          { op: 'oneOf', field: 'kind', values: ['Κανονική', 'Ειδική'] },
        ]),
      ),
    ),
    num(10),
  );
  const own: OwnField[] = [{ key: 'f:load', label: 'Φόρτος', expr: PER }];
  const peopleQ = (o: Partial<Query>): Query => ({
    source: 'people',
    range: R,
    measure: { kind: 'mean', field: 'f:load' },
    own,
    ...o,
  });
  it('the value of each person, then a mean by room', () => {
    const t = ok(runQuery(world(), peopleQ({ by: BY_ROOM })));
    const v = (n: number, d: number) => Math.round((n / d) * 10 * 100) / 100;
    const p = { 1: v(2, 31 - 5), 2: v(2, 31 - 2), 3: v(2, 31), 4: v(1, 31) };
    expect(t.rows.map((k) => k.label)).toEqual(['Θ1', 'Θ2', '—']);
    expect(t.cells[0][0]).toBeCloseTo((p[1] + p[2]) / 2, 10);
    expect(t.cells[1][0]).toBeCloseTo((p[3] + p[4]) / 2, 10);
    expect(t.cells[2][0]).toBeCloseTo(v(2, 31), 10);
  });
  it('a filter on an own field and a count behind it', () => {
    const t = ok(
      runQuery(
        world(),
        peopleQ({ measure: { kind: 'count' }, filters: [{ op: 'atLeast', field: 'f:load', value: 0.65 }] }),
      ),
    );
    expect(t.total).toBe(4); // 0.77, 0.69, 0.65, 0.65 pass; 0.32 does not
  });
  it('a person with no value gets none, not 0: the mean skips him', () => {
    const noDays: OwnField[] = [
      { key: 'f:q', label: 'Q', expr: op('div', duties, op('minus', { t: 'days' }, num(31))) },
    ];
    const t = ok(
      runQuery(world(), { source: 'people', range: R, measure: { kind: 'mean', field: 'f:q' }, own: noDays }),
    );
    expect(t.total).toBe(0); // every person is none: the mean of nothing is 0 in a plain measure
  });
  it('the mean over persons in `avg`', () => {
    const own2: OwnField[] = [{ key: 'f:d', label: 'D', expr: op('diffFrom', duties, { t: 'avg', of: duties }) }];
    const t = ok(runQuery(world(), { source: 'people', range: R, measure: { kind: 'sum', field: 'f:d' }, own: own2 }));
    expect(Math.abs(t.total)).toBeLessThan(0.05); // differences from the mean add up to ~0 (each rounded to 2 decimals)
  });
  it('checks the own list without rows', () => {
    expect(checkQuery(peopleQ({}))).toBeNull();
    expect(checkQuery(peopleQ({ own: [{ key: 'bad', label: 'X', expr: people }] }))).toContain('κλειδί');
    expect(
      checkQuery(
        peopleQ({ own: [{ key: 'f:load', label: 'Φόρτος', expr: leaf('people', { kind: 'sum', field: 'f:x' }) }] }),
      ),
    ).toContain('Φόρτος');
    expect(checkQuery({ ...peopleQ({}), measure: { kind: 'mean', field: 'f:zzz' } })).toBeTruthy();
  });
  it('the rows keep their own values: the source is not changed by an own field', () => {
    const s = world();
    const a = ok(runQuery(s, peopleQ({ by: BY_ROOM })));
    const b = ok(runQuery(s, peopleQ({ by: BY_ROOM })));
    expect(a).toEqual(b);
  });
});

describe('the words', () => {
  it('says each leaf with its source, brackets only where the tree needs them', () => {
    const w = termWords(
      op(
        'times',
        op('div', duties, op('minus', { t: 'days' }, leaf('status', { kind: 'sum', field: 'days' }))),
        num(10),
      ),
    );
    expect(w).toBe(
      'πλήθος (Υπηρεσίες, μόνο Έχει άτομο: ναι), διά (οι μέρες της περιόδου, μείον άθροισμα «Μέρες μέσα στο διάστημα» (Καταστάσεις)), επί 10',
    );
  });
  it('lists the sources once and says which are combined', () => {
    expect(termSources(op('div', duties, op('plus', people, duties)))).toEqual(['Υπηρεσίες', 'Στρατιώτες']);
    expect(combinesText(['Υπηρεσίες', 'Καταστάσεις'])).toBe('Συνδυάζει Υπηρεσίες και Καταστάσεις');
    expect(combinesText(['Α', 'Β', 'Γ'])).toBe('Συνδυάζει Α, Β και Γ');
    expect(combinesText(['Α'])).toBe('');
    expect(termSources(num(1))).toEqual([]);
  });
  it('decimal comma, mean and difference', () => {
    expect(termWords(num(2.5))).toBe('2,5');
    expect(termWords({ t: 'avg', of: people })).toContain('ο μέσος όρος');
    expect(termWords(op('diffFrom', people, { t: 'avg', of: people }))).toContain('διαφορά');
  });
});

describe('«Όλη η Μονάδα»', () => {
  it('a formula over two offices: each source joined, the total of the whole', () => {
    const parts: EachPart[] = [0, 1].map((i) => ({ name: 'Λόχος ' + i, officeId: 'o' + i, index: i, state: world() }));
    const t = ok(runQueryEach(parts, fq(op('div', duties, people), { by: BY_ROOM })));
    expect(t.cells.flat()).toEqual([2, 1.5, 2]);
    expect(t.total).toBe(1.8);
    const byOffice = ok(runQueryEach(parts, fq(op('plus', duties, people), { by: [{ field: 'office' }] })));
    expect(byOffice.total).toBe(28);
  });
  it('an own field in two offices keeps each person apart', () => {
    const parts: EachPart[] = [0, 1].map((i) => ({ name: 'Λόχος ' + i, officeId: 'o' + i, index: i, state: world() }));
    const own: OwnField[] = [{ key: 'f:n', label: 'N', expr: duties }];
    const t = ok(runQueryEach(parts, { source: 'people', range: R, measure: { kind: 'sum', field: 'f:n' }, own }));
    expect(t.total).toBe(18); // 9 filled seats in each office
  });
});

describe('storage', () => {
  const total: OwnFieldDef = {
    id: 'dfa1',
    kind: 'field',
    name: 'Υπηρεσίες ανά άτομο',
    per: 'total',
    expr: op('div', duties, people),
  };
  it('readQuery keeps a formula and own fields and drops a bad one', () => {
    const q = fq(op('div', duties, people), { by: BY_ROOM });
    expect(readQuery(JSON.parse(JSON.stringify(q)))).toEqual(q);
    const withOwn: Query = {
      source: 'people',
      range: R,
      measure: { kind: 'mean', field: 'f:x' },
      own: [{ key: 'f:x', label: 'X', expr: duties }],
    };
    expect(readQuery(JSON.parse(JSON.stringify(withOwn)))).toEqual(withOwn);
    expect(readQuery({ ...q, measure: { kind: 'formula', expr: { t: 'x' } } })).toBeNull();
    expect(readQuery({ ...withOwn, own: [{ key: 'bad', label: 'X', expr: duties }] })).toBeNull();
  });
  it('readDefs reads a field definition and drops a bad one; the helpers make the measure and the own field', () => {
    const list = readDefs([
      total,
      { ...total, id: 'dfa2', per: 'person' },
      { ...total, id: 'dfa3', per: 'x' },
      { ...total, id: 'dfa4', expr: { t: 'nope' } },
      { ...total, id: 'cat:z' },
      { ...total, id: 'dfa5', name: '' },
    ]);
    expect(list.map((d) => d.id)).toEqual(['dfa1', 'dfa2']);
    expect(formulaOf(total)).toEqual({ kind: 'formula', expr: total.expr, label: total.name });
    expect(ownFieldOf(total)).toBeNull();
    const person = list[1] as OwnFieldDef;
    expect(formulaOf(person)).toBeNull();
    expect(ownFieldOf(person)).toEqual({ key: 'f:dfa2', label: total.name, expr: total.expr });
    expect(readOwn([ownFieldOf(person)])).not.toBeNull();
  });
  it('saveDef and deleteDef accept a field and refuse a bad one', () => {
    const ctx = { today: '2026-12-15', newId: () => 'u1' };
    const s = apply(emptyState(), { t: 'saveDef', def: total }, ctx).state;
    expect(s.anaDefs).toEqual([total]);
    expect(() => apply(s, { t: 'saveDef', def: { ...total, name: ' ' } }, ctx)).toThrow();
    expect(() => apply(s, { t: 'saveDef', def: { ...total, expr: { t: 'x' } as unknown as Term } }, ctx)).toThrow(
      /τύπος/,
    );
    expect(() => apply(s, { t: 'saveDef', def: { ...total, kind: 'tile' } as never }, ctx)).toThrow();
    expect(apply(s, { t: 'deleteDef', id: 'dfa1' }, ctx).state.anaDefs).toEqual([]);
  });
  it('one undo for each command, through the database', async () => {
    const ctx = { today: '2026-12-15', newId: () => 'u1' };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gifm-'));
    let st = new Store(dir, WASM);
    await st.open();
    const p1 = st.commit(apply(st.state, { t: 'saveDef', def: total }, ctx).state);
    const p2 = st.commit(apply(st.state, { t: 'saveDef', def: { ...total, id: 'dfa2', per: 'person' } }, ctx).state);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.state.anaDefs!.map((d) => d.id).sort()).toEqual(['dfa1', 'dfa2']);
    st.revert(p2);
    expect(st.state.anaDefs!.map((d) => d.id)).toEqual(['dfa1']);
    st.revert(p1);
    expect(st.state.anaDefs ?? []).toEqual([]);
    st.close();
  });
});
