// «Αναλύσεις» L25.15: all the chart kinds, the pure part: which kind fits which question and why not, the buckets of the
// distribution (zero bucket, «N+», cadre, filters), the geometry of the pie, the axis of the dots, and the stored chart.
import { describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import { readSaved } from '../src/core/analytics/saved';
import type { Query, Table } from '../src/core/analytics/types';
import { MAX_BUCKETS, NO_ZERO_NOTE, distAsks, distOf } from '../src/renderer/pages/analyses/model/dist';
import { lookOff, noFitMore } from '../src/renderer/pages/analyses/model/kindFit';
import { sheetOfDist } from '../src/renderer/pages/analyses/model/sheetOf';
import { kindButtons, noFit, shownKind } from '../src/renderer/pages/analyses/model/view';
import { PIE_MAX, dotsDomain, pieSlices } from '../src/renderer/shared/ui/charts';
import { world } from './support/analyses-people-world';

const RANGE = { from: '2026-12-07' as const, to: '2026-12-13' as const };
const duties = (o: Partial<Query> = {}): Query => ({
  source: 'duties',
  range: RANGE,
  measure: { kind: 'count' },
  filters: [{ op: 'is', field: 'filled', value: true }],
  ...o,
});
/** A table of one column with a row for each value (keys `p:<n>`), like the answer cut by the person. */
const personTable = (values: number[]): Table => ({
  cols: [{ key: '', label: 'x' }],
  rows: values.map((_, i) => ({ key: 'p:' + (i + 1), label: 'P' + (i + 1) })),
  cells: values.map((v) => [v]),
  ids: values.map(() => [[]]),
  who: values.map((_, i) => [['p:' + (i + 1)]]),
  rowTotals: values,
  colTotals: [values.reduce((a, b) => a + b, 0)],
  total: values.reduce((a, b) => a + b, 0),
  missing: [],
});
/** A table with `n` rows and `cols` columns of 1s, for the fit rules that read its shape. */
const shaped = (n: number, cols = 1, v = 1): Table => ({
  cols: Array.from({ length: cols }, (_, j) => ({ key: 'c' + j, label: 'C' + j })),
  rows: Array.from({ length: n }, (_, i) => ({ key: 'r' + i, label: 'R' + i })),
  cells: Array.from({ length: n }, () => Array.from({ length: cols }, () => v)),
  ids: [],
  who: [],
  rowTotals: Array.from({ length: n }, () => v * cols),
  colTotals: [],
  total: 0,
  missing: [],
});
const idsOf = (q: Query, t?: Table, look?: { colour: boolean | null; small: boolean }) =>
  Object.fromEntries(kindButtons(q, 'auto', t, look).map((b) => [b.id, b.off ? b.tip : null]));

describe('which new kind fits which question, and the reason when it does not', () => {
  it('no group: the distribution fits a count of a source with people; the others say why not', () => {
    const r = idsOf(duties());
    expect(r.dist).toBeNull();
    expect(r.pie).toBe('Πίτα: μόνο με μία ομάδα (τα κομμάτια ενός συνόλου)');
    expect(r.stacked100).toBe('Σε σωρό 100%: χρειάζεται δεύτερη ομάδα');
    expect(r.dots).toContain('Σημεία: χρειάζεται δεύτερη ομάδα');
    expect(r.colour).toBe('Πίνακας με χρώμα: χρειάζεται δεύτερη ομάδα');
    expect(r.small).toBe('Μικρά γραφήματα: χρειάζεται δεύτερη ομάδα');
  });
  it('the distribution: a sum fits, a mean and a source without people do not, a group does not', () => {
    expect(noFitMore(duties({ measure: { kind: 'sum', field: 'days' } }), 'dist')).toBeNull();
    expect(noFitMore(duties({ measure: { kind: 'mean', field: 'days' } }), 'dist')).toBe(
      'Κατανομή: μόνο για πλήθος ή άθροισμα',
    );
    expect(noFitMore({ ...duties(), source: 'hkai' }, 'dist')).toContain('κάτι που ανήκει σε άτομα');
    expect(noFitMore({ ...duties(), source: 'people' }, 'dist')).toContain('κάτι που ανήκει σε άτομα');
    expect(noFitMore(duties({ by: [{ field: 'room' }] }), 'dist')).toBe('Κατανομή: μόνο χωρίς ομάδα (μετρά τα άτομα)');
  });
  it('one group: the pie fits 2 to 5 parts of counts, and says how many there are when it does not', () => {
    const q = duties({ by: [{ field: 'room' }] });
    expect(noFitMore(q, 'pie')).toBeNull();
    for (const n of [2, 3, PIE_MAX]) expect(noFitMore(q, 'pie', shaped(n))).toBeNull();
    expect(noFitMore(q, 'pie', shaped(1))).toBe('Πίτα: μόνο 2 έως 5 κομμάτια ενός συνόλου (εδώ 1)');
    expect(noFitMore(q, 'pie', shaped(6))).toBe('Πίτα: μόνο 2 έως 5 κομμάτια ενός συνόλου (εδώ 6)');
    expect(noFitMore(q, 'pie', shaped(0))).toContain('(εδώ 0)');
    // an empty or a negative part, a zero total
    expect(noFitMore(q, 'pie', shaped(3, 1, 0))).toBe('Πίτα: κάθε κομμάτι πρέπει να είναι πάνω από 0');
    expect(noFitMore(q, 'pie', shaped(3, 1, -2))).toBe('Πίτα: κάθε κομμάτι πρέπει να είναι πάνω από 0');
  });
  it('the pie: a difference from the mean or a share is not a part of a total', () => {
    const q = duties({ by: [{ field: 'room' }] });
    expect(noFitMore({ ...q, measure: { kind: 'diffMean', of: { kind: 'count' } } }, 'pie')).toBe(
      'Πίτα: μόνο για πλήθος, διαφορετικά άτομα ή άθροισμα',
    );
    expect(noFitMore({ ...q, measure: { kind: 'shareTotal' } }, 'pie')).toContain('μόνο για πλήθος');
    expect(noFitMore({ ...q, measure: { kind: 'distinct', field: '$who' } }, 'pie')).toBeNull();
  });
  it('a date group: a month group of 3 months fits a pie, a day group of 31 does not', () => {
    const q = duties({ by: [{ field: 'day', by: 'month' }] });
    expect(noFitMore(q, 'pie', shaped(3))).toBeNull();
    expect(noFitMore(duties({ by: [{ field: 'day', by: 'day' }] }), 'pie', shaped(31))).toContain('(εδώ 31)');
  });
  it('two groups: 100% stacks need an adding measure; the dots need exactly 2 columns; the table looks fit', () => {
    const q = duties({ by: [{ field: 'room' }, { field: 'si' }] });
    expect(noFitMore(q, 'stacked100')).toBeNull();
    expect(noFitMore({ ...q, measure: { kind: 'mean', field: 'days' } }, 'stacked100')).toBe(
      'Σε σωρό 100%: μόνο για πλήθος, διαφορετικά άτομα ή άθροισμα',
    );
    expect(noFitMore(q, 'dots')).toBeNull();
    expect(noFitMore(q, 'dots', shaped(3, 2))).toBeNull();
    expect(noFitMore(q, 'dots', shaped(3, 3))).toBe('Σημεία: η δεύτερη ομάδα να έχει ακριβώς 2 τιμές (εδώ 3)');
    expect(lookOff(q, 'colour')).toBeNull();
    expect(lookOff(q, 'small', shaped(3, 2))).toBeNull();
    expect(lookOff(q, 'small', shaped(3, 1))).toBe('Μικρά γραφήματα: χρειάζεται δεύτερη ομάδα');
  });
  it('noFit and shownKind know the new kinds; a kind that does not fit falls back to the suggested one', () => {
    const one = duties({ by: [{ field: 'room' }] });
    expect(noFit(one, 'pie')).toBeNull();
    expect(noFit(one, 'stacked100')).not.toBeNull();
    expect(shownKind(one, 'pie')).toBe('pie');
    expect(shownKind(one, 'pie', shaped(8))).toBe('bars');
    expect(shownKind(one, 'dots')).toBe('bars');
    expect(shownKind(duties(), 'dist')).toBe('dist');
  });
  it('the row has every kind of the mockup, the table looks mark their own button, and the suggested one is marked', () => {
    const two = duties({ by: [{ field: 'room' }, { field: 'si' }] });
    const on = (look?: { colour: boolean | null; small: boolean }) =>
      kindButtons(two, 'table', shaped(3, 2), look)
        .filter((b) => b.on)
        .map((b) => b.id);
    expect(on()).toEqual(['table']);
    expect(on({ colour: null, small: false })).toEqual(['table']);
    expect(on({ colour: true, small: false })).toEqual(['colour']);
    expect(on({ colour: true, small: true })).toEqual(['small']);
    expect(kindButtons(two, 'auto').find((b) => b.suggested)?.id).toBe('table');
    expect(kindButtons(duties({ by: [{ field: 'room' }] }), 'auto').find((b) => b.suggested)?.id).toBe('columns');
  });
});

describe('the buckets of «Πόσοι έκαναν 0, 1, 2…»', () => {
  const s = world(8);
  const ask = (q: Query) => {
    const a = distAsks(q);
    const run = (x: Query | null): Table | null => {
      if (!x) return null;
      const r = runQuery(s, x);
      return r.ok ? r : null;
    };
    return { a, person: run(a.person) as Table, people: run(a.people) };
  };
  it('asks the number cut by the person, and the people who could have it with the conditions about the PERSON only', () => {
    const q = duties({
      filters: [
        { op: 'is', field: 'filled', value: true },
        { op: 'is', field: 'room', value: 3 },
      ],
    });
    const a = distAsks(q);
    expect(a.person.by).toEqual([{ field: '$who' }]);
    expect(a.person.filters).toEqual(q.filters);
    expect(a.people).toMatchObject({
      source: 'people',
      by: [{ field: '$who' }],
      filters: [{ op: 'is', field: 'room', value: 3 }],
    });
    expect(distAsks({ ...q, source: 'cadreDuties', filters: [] }).people?.source).toBe('cadre');
    expect(distAsks({ ...q, source: 'cadreAbs' }).people?.source).toBe('cadre');
  });
  it('on the real engine: the soldiers with no duty are the bucket 0, and a press has their keys', () => {
    const { person, people } = ask(duties());
    const d = distOf(person, people);
    // world: five soldiers with duties (4 with 2, 1 with 1) and three with none
    expect(d.table.rows.map((r) => r.label)).toEqual(['0', '1', '2']);
    expect(d.table.cells.map((c) => c[0])).toEqual([3, 1, 4]);
    expect(d.table.who[0][0].sort()).toEqual(['p:6', 'p:7', 'p:8']);
    expect(d.table.total).toBe(8);
    expect(d.note).toBeNull();
  });
  it('a person condition narrows the people too (room 3 = the three with no duty)', () => {
    const { person, people } = ask(
      duties({
        filters: [
          { op: 'is', field: 'filled', value: true },
          { op: 'is', field: 'room', value: 3 },
        ],
      }),
    );
    const d = distOf(person, people);
    expect(d.table.cells.map((c) => c[0])).toEqual([3]);
    expect(d.table.rows.map((r) => r.label)).toEqual(['0']);
  });
  it('a sum counts each person once in the bucket of his total', () => {
    const { person, people } = ask({
      source: 'status',
      range: { from: '2026-11-01', to: '2026-12-31' },
      measure: { kind: 'sum', field: 'days' },
    });
    const d = distOf(person, people);
    expect(d.table.total).toBe(8);
    expect(d.table.cells[0][0]).toBe(6);
  });
  it('without the people the zero bucket is left out and the note says so', () => {
    const d = distOf(personTable([1, 2, 2, 3]), null);
    expect(d.table.rows.map((r) => r.label)).toEqual(['1', '2', '3']);
    expect(d.table.cells.map((c) => c[0])).toEqual([1, 2, 1]);
    expect(d.note).toBe(NO_ZERO_NOTE);
    expect(NO_ZERO_NOTE).toBe('Χωρίς όσους έκαναν 0.');
  });
  it('a person with a total of 0 is in the bucket 0; fractions go down; a negative or odd number never makes a NaN', () => {
    const d = distOf(personTable([0, 0.9, 1.7, -3, Number.NaN]), personTable([]));
    expect(d.table.cells.map((c) => c[0])).toEqual([4, 1]);
    expect(JSON.stringify(d.table)).not.toContain('null');
  });
  it('the last bucket is «N+» and there are at most 8 columns, from 400 people', () => {
    const values = Array.from({ length: 400 }, (_, i) => i % 23);
    const d = distOf(personTable(values), personTable([...values, 0, 0]));
    expect(d.table.rows).toHaveLength(MAX_BUCKETS);
    expect(d.table.rows.map((r) => r.label)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7+']);
    expect(d.table.total).toBe(402);
    const last = d.table.who[MAX_BUCKETS - 1][0];
    expect(last).toHaveLength(values.filter((v) => v >= 7).length);
    expect(d.table.rowTotals.reduce((a, b) => a + b, 0)).toBe(402);
  });
  it('exactly 8 buckets is not cut; 9 gets the «N+»', () => {
    const eight = distOf(personTable([0, 1, 2, 3, 4, 5, 6, 7]), personTable([]));
    expect(eight.table.rows.map((r) => r.label)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7']);
    const nine = distOf(personTable([0, 1, 2, 3, 4, 5, 6, 7, 8]), personTable([]));
    expect(nine.table.rows.map((r) => r.label).slice(-2)).toEqual(['6', '7+']);
    expect(nine.table.cells[7][0]).toBe(2);
  });
  it('nobody at all: one empty bucket, no NaN; one person', () => {
    const none = distOf(personTable([]), null);
    expect(none.table.total).toBe(0);
    expect(JSON.stringify(none.table)).not.toContain('NaN');
    const one = distOf(personTable([4]), personTable([4]));
    expect(one.table.rows.map((r) => r.label)).toEqual(['0', '1', '2', '3', '4']);
    expect(one.table.cells.map((c) => c[0])).toEqual([0, 0, 0, 0, 1]);
  });
  it('the Excel sheet of a distribution holds the buckets and their total', () => {
    const d = distOf(personTable([1, 1, 2]), personTable([1, 1, 2, 3]));
    const sheet = sheetOfDist('Κατανομή', duties(), d.table, 'PNG');
    expect(sheet.heads).toEqual(['Πόσες φορές', 'Άτομα']);
    expect(sheet.rows).toEqual([
      ['0', 1],
      ['1', 2],
      ['2', 1],
    ]);
    expect(sheet.total).toEqual(['Σύνολο', 4]);
    expect(sheet.png).toBe('PNG');
  });
});

describe('the pie', () => {
  const part = (v: number, i = 0) => ({ key: 'k' + i, label: 'L' + i, value: v });
  it("one part is a whole circle; two to five parts add up to 100 and start at 12 o'clock", () => {
    const one = pieSlices([part(7)], 100, 100, 80);
    expect(one).toHaveLength(1);
    expect(one[0].pct).toBe(100);
    expect(one[0].path).not.toContain('NaN');
    for (const n of [2, 3, 4, 5]) {
      const s = pieSlices(
        Array.from({ length: n }, (_, i) => part(i + 1, i)),
        100,
        100,
        80,
      );
      expect(s).toHaveLength(n);
      expect(s.reduce((a, x) => a + x.pct, 0)).toBeCloseTo(100, 6);
      expect(s[0].path).toContain('L100 20');
      expect(s.every((x) => !/NaN|Infinity/.test(x.path + x.lx + x.ly))).toBe(true);
    }
  });
  it('a big slice takes the long arc; the label of a slice on the left is anchored at its end', () => {
    const [big, small] = pieSlices([part(90, 0), part(10, 1)], 100, 100, 80);
    expect(big.path).toContain('A80 80 0 1 1');
    expect(big.right).toBe(true);
    expect(small.right).toBe(false);
  });
  it('no total, negative and empty parts give no slice', () => {
    expect(pieSlices([], 0, 0, 10)).toEqual([]);
    expect(pieSlices([part(0)], 0, 0, 10)).toEqual([]);
    expect(pieSlices([part(-4, 0), part(2, 1)], 0, 0, 10).map((s) => s.key)).toEqual(['k1']);
  });
});

describe('the axis of the dots', () => {
  it('starts from 0 by default, the 0-100 domain for a percent', () => {
    const a = dotsDomain([88, 91, 85], '%');
    expect(a.min).toBe(0);
    expect(a.from).toBeUndefined();
    expect(a.max).toBe(100);
    expect(dotsDomain([3, 9, 5]).ticks[0]).toBe(0);
  });
  it('a near scale starts under the smallest value and says where («από 80»), never under 0', () => {
    const a = dotsDomain([88, 91, 85], '%', true);
    expect(a.from).toBeGreaterThan(0);
    expect(a.from).toBeLessThanOrEqual(85);
    expect(a.ticks[0]).toBe(a.from);
    expect(a.max).toBeGreaterThanOrEqual(91);
    // the values reach down to 0: nothing to cut
    expect(dotsDomain([0, 5, 9], '', true).from).toBeUndefined();
    // all the same, and nothing at all
    expect(dotsDomain([80, 80], '', true).from).toBeLessThan(80);
    expect(dotsDomain([], '', true).min).toBe(0);
  });
});

describe('the stored chart', () => {
  const entry = (chart: unknown) => ({
    id: 'a1',
    name: 'N',
    query: { source: 'duties', range: RANGE, measure: { kind: 'count' } },
    chart,
    made: '2026-12-01',
  });
  it('keeps each new kind; an unknown one becomes auto, as before', () => {
    for (const c of ['stacked100', 'dist', 'dots', 'pie']) expect(readSaved([entry(c)])[0].chart).toBe(c);
    expect(readSaved([entry('cone')])[0].chart).toBe('auto');
    expect(readSaved([entry('colour')])[0].chart).toBe('auto');
    expect(readSaved([entry(null)])[0].chart).toBe('auto');
  });
});
