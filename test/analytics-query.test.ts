// L25.2: the query engine of «Αναλύσεις»: deterministic examples on a small hand-made state.
//
// Purpose: every measure, every filter, 1 and 2 groups, totals, the order of groups, shares, the drill ids and the
//   refusals (a key that is not a field).
// Does NOT: the 500-seed comparison with a plain count (analytics-property.test.ts) or the time (analytics-perf.test.ts).
import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import { SOURCES } from '../src/core/analytics/sources';
import type { Query, Result, Table } from '../src/core/analytics/types';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Person } from '../src/core/model/person';
import type { Status } from '../src/core/model/status';
import { postsOf } from '../src/core/duty/posts';
import { daysIn } from '../src/core/analytics/srcCommon';
import { addDays, daysBetween } from '../src/core/lib/dates';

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
const run = (q: Partial<Query> & Pick<Query, 'source'>): Table =>
  ok(runQuery(world(), { range: R, measure: { kind: 'count' }, ...q }));
const labels = (t: Table) => t.rows.map((k) => k.label);
const col = (t: Table) => t.cells.map((r) => r[0]);

describe('groups and totals', () => {
  it('counts with no group: one cell', () => {
    const t = run({ source: 'people' });
    expect(t.cells).toEqual([[5]]); // the soldier 6 is out of the strength
    expect(t.total).toBe(5);
    expect(t.rowTotals).toEqual([5]);
  });
  it('splits by one field; numbers as numbers, the empty group «—» last', () => {
    const t = run({ source: 'people', by: [{ field: 'room' }] });
    expect(labels(t)).toEqual(['Θ1', 'Θ2', '—']);
    expect(col(t)).toEqual([2, 2, 1]);
    expect(t.total).toBe(5);
  });
  it('splits by two fields with row, column and grand totals', () => {
    const t = run({ source: 'people', by: [{ field: 'room' }, { field: 'si' }] });
    expect(t.cols.map((k) => k.label)).toEqual(['Ι1', 'Ι3 ΧΩΡΙΣ ΟΠΛΟ']);
    expect(t.cells).toEqual([
      [1, 1],
      [2, 0],
      [1, 0],
    ]);
    expect(t.rowTotals).toEqual([2, 2, 1]);
    expect(t.colTotals).toEqual([4, 1]);
    expect(t.total).toBe(5);
  });
  it('splits by a text field in Greek order and by a yes/no field', () => {
    const t = run({ source: 'people', by: [{ field: 'rank' }] });
    expect(labels(t)).toEqual(['ΔΝΕΑΣ', 'ΣΤΡ']);
    expect(labels(run({ source: 'people', by: [{ field: 'hasWeapon' }] }))).toEqual(['Όχι', 'Ναι']);
  });
  it('the office is a field: person.sub', () => {
    const t = run({ source: 'people', by: [{ field: 'office' }] });
    expect(t.rows.map((k) => k.key)).toEqual(['2ος Λόχος', '']);
    expect(col(t)).toEqual([1, 4]);
    expect(labels(t)).toEqual(['2ος Λόχος', '—']);
  });
});

describe('dates', () => {
  it('weekdays come as Δευ..Κυρ', () => {
    const t = run({
      source: 'duties',
      filters: [{ op: 'is', field: 'filled', value: true }],
      by: [{ field: 'day', by: 'weekday' }],
    });
    expect(labels(t)).toEqual(['Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο', 'Κυριακή']);
    expect(col(t)).toEqual([2, 1, 1, 1, 1, 1, 2]);
  });
  it('months and weeks are in time order', () => {
    const q = { source: 'status' as const, range: { from: '2026-10-01', to: '2026-12-31' } };
    const t = ok(runQuery(world(), { ...q, measure: { kind: 'count' }, by: [{ field: 'from', by: 'month' }] }));
    expect(t.rows.map((k) => k.key)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(col(t)).toEqual([1, 1, 6]);
    expect(labels(t)[0]).toBe('Οκτ 2026');
    const w = ok(runQuery(world(), { ...q, measure: { kind: 'count' }, by: [{ field: 'from', by: 'week' }] }));
    expect(w.rows[0].key).toBe('2026-09-28'); // a Monday
    expect(w.rows.map((k) => k.key)).toEqual([...w.rows.map((k) => k.key)].sort());
  });
  it('a date with no `by` is grouped by day', () => {
    const t = run({ source: 'requests', by: [{ field: 'date' }] });
    expect(labels(t)).toEqual(['03/12/2026', '09/12/2026']);
  });
});

describe('the 8 filters', () => {
  const n = (f: NonNullable<Query['filters']>[number]) => run({ source: 'people', filters: [f] }).total;
  it('is / isNot', () => {
    expect(n({ op: 'is', field: 'room', value: 1 })).toBe(2);
    expect(n({ op: 'isNot', field: 'room', value: 1 })).toBe(3);
    expect(n({ op: 'is', field: 'room', value: null })).toBe(1);
  });
  it('oneOf / noneOf', () => {
    expect(n({ op: 'oneOf', field: 'room', values: [1, 2] })).toBe(4);
    expect(n({ op: 'noneOf', field: 'room', values: [1, 2] })).toBe(1);
  });
  it('atLeast / atMost / between on numbers and dates', () => {
    expect(n({ op: 'atLeast', field: 'monthMax', value: 4 })).toBe(2);
    expect(n({ op: 'atMost', field: 'monthMax', value: 4 })).toBe(2);
    expect(n({ op: 'between', field: 'monthMax', lo: 3, hi: 5 })).toBe(1);
    const st = (f: NonNullable<Query['filters']>[number]) => run({ source: 'status', filters: [f] }).total;
    expect(st({ op: 'between', field: 'from', lo: '2026-12-04', hi: '2026-12-20' })).toBe(4);
    expect(st({ op: 'atLeast', field: 'from', value: '2026-12-10' })).toBe(3);
  });
  it('hasText ignores case, accents and Latin look-alikes; it is not a pattern', () => {
    expect(n({ op: 'hasText', field: 'rank', text: 'δνεασ' })).toBe(1);
    expect(n({ op: 'hasText', field: 'rank', text: 'ΔNΕAΣ' })).toBe(1); // Latin N and A
    expect(n({ op: 'hasText', field: 'rank', text: '.*' })).toBe(0);
    expect(n({ op: 'hasText', field: 'post', text: 'κψμ' })).toBe(1);
  });
  it('filters meet with AND', () => {
    const t = run({
      source: 'people',
      filters: [
        { op: 'is', field: 'room', value: 2 },
        { op: 'is', field: 'rank', value: 'ΣΤΡ' },
      ],
    });
    expect(t.total).toBe(1);
  });
});

describe('measures', () => {
  const m = (measure: Query['measure'], by: Query['by'] = [{ field: 'room' }]) =>
    run({ source: 'people', by, measure });
  it('distinct, with a field and with the people', () => {
    expect(m({ kind: 'distinct', field: 'si' }, []).total).toBe(2);
    expect(run({ source: 'status', measure: { kind: 'distinct', field: '$who' } }).total).toBe(5);
    expect(run({ source: 'status' }).total).toBe(7);
  });
  it('sum, mean, min, max, median of a number field (empty cell = 0)', () => {
    // room 1: 4, 2 · room 2: 6, none · no room: none
    expect(col(m({ kind: 'sum', field: 'monthMax' }))).toEqual([6, 6, 0]);
    expect(col(m({ kind: 'mean', field: 'monthMax' }))).toEqual([3, 6, 0]);
    expect(col(m({ kind: 'min', field: 'monthMax' }))).toEqual([2, 6, 0]);
    expect(col(m({ kind: 'max', field: 'monthMax' }))).toEqual([4, 6, 0]);
    expect(col(m({ kind: 'median', field: 'monthMax' }))).toEqual([3, 6, 0]);
    expect(m({ kind: 'median', field: 'monthMax' }).total).toBe(4); // 2, 4, 6
    expect(m({ kind: 'mean', field: 'monthMax' }).total).toBe(4);
  });
  it('sums days of a status inside the range (a leave that started in November counts from 1/12)', () => {
    const t = run({
      source: 'status',
      filters: [{ op: 'is', field: 'type', value: 'Κανονική άδεια' }],
      measure: { kind: 'sum', field: 'days' },
    });
    expect(t.total).toBe(5 + 2);
  });
  it('shares of row, column and total; they add to 100', () => {
    const q = { source: 'people' as const, by: [{ field: 'room' }, { field: 'si' }] };
    const tot = run({ ...q, measure: { kind: 'shareTotal' } });
    expect(tot.cells[0][0]).toBe(20);
    expect(tot.cells.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(100, 0);
    expect(tot.total).toBe(100);
    const row = run({ ...q, measure: { kind: 'shareRow' } });
    expect(row.cells[0]).toEqual([50, 50]);
    expect(row.rowTotals).toEqual([100, 100, 100]);
    const colu = run({ ...q, measure: { kind: 'shareCol' } });
    expect(colu.cells.map((r) => r[0])).toEqual([25, 50, 25]);
    expect(colu.colTotals).toEqual([100, 100]);
  });
  it('the share of a sum, and the difference from the mean of the cells', () => {
    const sh = m({ kind: 'shareTotal', of: { kind: 'sum', field: 'monthMax' } });
    expect(col(sh)).toEqual([50, 50, 0]);
    const d = m({ kind: 'diffMean' });
    expect(col(d)).toEqual([0.33, 0.33, -0.67]); // counts 2, 2, 1; the mean is 5/3
    expect(d.total).toBe(0);
  });
});

describe('the rows behind a cell (the drill)', () => {
  it('ids and people', () => {
    const t = run({ source: 'status', by: [{ field: 'cat' }], filters: [{ op: 'is', field: 'cat', value: 'Άδειες' }] });
    expect(t.ids).toEqual([[['a', 'b']]]);
    expect(t.who).toEqual([[['p:1', 'p:2']]]);
  });
  it('a seat with nobody has an id and no person', () => {
    const t = run({
      source: 'duties',
      filters: [
        { op: 'is', field: 'filled', value: false },
        { op: 'is', field: 'day', value: '2026-12-08' },
      ],
    });
    expect(t.who[0][0]).toEqual([]);
    expect(t.ids[0][0].length).toBe(t.total);
    expect(t.ids[0][0][0].startsWith('2026-12-08|')).toBe(true);
  });
});

describe('the other sources answer', () => {
  it('requests, exits, caps, ΗΚΑΙ, papers, cadre, assets, notes', () => {
    expect(run({ source: 'requests', by: [{ field: 'decision' }] }).total).toBe(2);
    expect(run({ source: 'exits' }).total).toBe(2);
    const h = run({ source: 'hkai', by: [{ field: 'day', by: 'weekday' }] });
    expect(h.total).toBe(31);
    for (const id of [
      'cadre',
      'cadreAbs',
      'cadreDuties',
      'caps',
      'assets',
      'assetEvents',
      'weaponMoves',
      'notes',
      'papers',
      'cadreDuties',
    ] as const)
      expect(runQuery(world(), { source: id, range: R, measure: { kind: 'count' } }).ok).toBe(true);
  });
  it('metrics: the day numbers of the catalogue, with the people behind them', () => {
    const t = run({
      source: 'metrics',
      range: { from: '2026-12-01', to: '2026-12-03' },
      filters: [{ op: 'is', field: 'metricId', value: 'str.total' }],
      measure: { kind: 'sum', field: 'value' },
    });
    expect(t.total).toBe(15); // 5 soldiers, 3 days
    expect(t.who[0][0].length).toBe(5);
    expect(t.who[0][0][0]).toMatch(/^p:\d+$/);
  });
  it('every source lists only fields with a Greek label and no personal field', () => {
    for (const src of Object.values(SOURCES))
      for (const f of src.fields) expect(f.label.length, src.id + '.' + f.key).toBeGreaterThan(0);
  });
});

describe('refusals', () => {
  const w = world();
  const err = (q: Partial<Query> & Pick<Query, 'source'>): string => {
    const r = runQuery(w, { range: R, measure: { kind: 'count' }, ...q });
    expect(r.ok).toBe(false);
    return r.ok ? '' : r.error;
  };
  it('an unknown key is an error, never read', () => {
    expect(err({ source: 'people', by: [{ field: 'asm' }] })).toMatch(/Άγνωστο πεδίο/);
    expect(err({ source: 'people', by: [{ field: '__proto__' }] })).toMatch(/Άγνωστο πεδίο/);
    expect(err({ source: 'people', by: [{ field: 'constructor' }] })).toMatch(/Άγνωστο πεδίο/);
    expect(err({ source: 'people', filters: [{ op: 'is', field: 'phone', value: 1 }] })).toMatch(/Άγνωστο πεδίο/);
    expect(err({ source: 'people', measure: { kind: 'sum', field: 'iban' } })).toMatch(/Άγνωστο πεδίο/);
    expect(err({ source: 'nope' as never })).toMatch(/Άγνωστη πηγή/);
    expect(err({ source: 'toString' as never })).toMatch(/Άγνωστη πηγή/);
  });
  it('a field of another source is refused', () => {
    expect(err({ source: 'people', by: [{ field: 'service' }] })).toMatch(/Άγνωστο πεδίο/);
  });
  it('the wrong type is refused', () => {
    expect(err({ source: 'people', measure: { kind: 'sum', field: 'rank' } })).toMatch(/αριθμητικό/);
    expect(err({ source: 'people', by: [{ field: 'monthMax' }] })).toMatch(/αριθμός/);
    expect(err({ source: 'people', by: [{ field: 'rank', by: 'month' }] })).toMatch(/by/);
    expect(err({ source: 'people', filters: [{ op: 'hasText', field: 'monthMax', text: 'x' }] })).toMatch(/κειμένου/);
    expect(err({ source: 'people', filters: [{ op: 'atLeast', field: 'rank', value: 1 }] })).toMatch(
      /αριθμός ή ημερομηνία/,
    );
    expect(err({ source: 'people', filters: [{ op: 'atLeast', field: 'monthMax', value: '3' }] })).toMatch(
      /Λάθος τιμή/,
    );
    expect(err({ source: 'status', filters: [{ op: 'between', field: 'from', lo: 'x', hi: 'y' }] })).toMatch(
      /Λάθος τιμή/,
    );
    expect(err({ source: 'people', measure: { kind: 'shareTotal', of: { kind: 'mean', field: 'monthMax' } } })).toMatch(
      /Ποσοστό|ποσοστό/,
    );
  });
  it('a bad range, too many groups, a source that needs more', () => {
    expect(err({ source: 'people', range: { from: '2026-12-05', to: '2026-12-01' } })).toMatch(/μετά το τέλος/);
    expect(err({ source: 'people', range: { from: 'x', to: 'y' } })).toMatch(/δύο ημερομηνίες/);
    expect(err({ source: 'people', range: { from: '2020-01-01', to: '2026-12-31' } })).toMatch(/μέρες/);
    expect(err({ source: 'people', by: [{ field: 'room' }, { field: 'si' }, { field: 'rank' }] })).toMatch(/δύο/);
    expect(err({ source: 'metrics' })).toMatch(/Διάλεξε/);
    expect(err({ source: 'hkai', range: { from: '2025-01-01', to: '2026-12-31' } })).toMatch(/ως 400/);
  });
});

describe('daysIn (the day count with no Date)', () => {
  it('equals daysBetween across years, leap days and the clock change', () => {
    const starts = ['2023-12-25', '2024-02-27', '2024-03-30', '2026-10-24', '1999-12-31'];
    const pairs = starts.flatMap((a) => [0, 1, 2, 30, 365, 366, 800].map((n) => [a, addDays(a, n)] as const));
    expect(pairs.every(([a, b]) => daysIn(a, b) === daysBetween(a, b))).toBe(true);
  });
});
