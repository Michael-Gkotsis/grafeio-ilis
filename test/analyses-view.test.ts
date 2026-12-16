// «Αναλύσεις» (L25.4a): the words of the sentence, the changes it makes to a question, which charts fit and why, the
// series of each chart from a table, and the people behind a number.
import { describe, expect, it } from 'vitest';
import { checkQuery, runQuery } from '../src/core/analytics/query';
import type { Query, Table } from '../src/core/analytics/types';
import {
  newQuery,
  numFieldOf,
  withDim,
  withDimBy,
  withFilter,
  withNumField,
  withOp,
  withoutFilter,
  withRange,
  withSource,
} from '../src/renderer/pages/analyses/model/edit';
import {
  FOLDED,
  WHOLE_ROW,
  barRows,
  cellOfPick,
  cellTitle,
  hasData,
  kindButtons,
  monthValues,
  noFit,
  sentenceText,
  shape,
  shownKind,
  titleOf,
  unitOf,
  whoKeysOf,
  whoRows,
} from '../src/renderer/pages/analyses/model/view';
import {
  OPS,
  dimText,
  filterFields,
  filterText,
  groupFields,
  numberFields,
  opsFor,
  quickOf,
  quickRange,
  rangeText,
  sourceChoices,
} from '../src/renderer/pages/analyses/model/words';
import { SOURCE_IDS } from '../src/core/analytics/types';
import { fakeState } from './fixtures';

const TODAY = '2026-10-15';
const Q = (extra: Partial<Query> = {}): Query => ({ ...newQuery(TODAY), ...extra });
const ok = (q: Query) => expect(checkQuery(q)).toBeNull();
const tableOf = (q: Query): Table => {
  const r = runQuery(fakeState(40), q);
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe('words', () => {
  it('lists every source, the operations of Έντυπα and the quick days', () => {
    expect(sourceChoices().map((s) => s.id)).toEqual([...SOURCE_IDS]);
    expect(OPS.map((o) => o.label)).toEqual([
      'Πλήθος',
      'Διαφορετικά άτομα',
      'Άθροισμα',
      'Μέσος όρος',
      'Ελάχιστο',
      'Μέγιστο',
      'Διάμεσος',
      '% της γραμμής',
      '% της στήλης',
      '% του συνόλου',
      'Διαφορά από τον μέσο όρο',
    ]);
    expect(quickRange('month', TODAY)).toEqual({ from: '2026-10-01', to: TODAY });
    expect(quickRange('months3', TODAY)).toEqual({ from: '2026-08-01', to: TODAY });
    expect(quickRange('months3', '2026-02-10')).toEqual({ from: '2025-12-01', to: '2026-02-10' });
    expect(quickRange('year', TODAY)).toEqual({ from: '2026-01-01', to: TODAY });
    expect(quickOf(quickRange('year', TODAY), TODAY)).toBe('year');
    expect(quickOf({ from: '2026-10-02', to: TODAY }, TODAY)).toBeNull();
    expect(rangeText({ from: '2026-10-01', to: TODAY })).toBe('από 01/10/2026 ως 15/10/2026');
  });
  it('offers «Γραφείο» (office) only in «Όλη η Μονάδα», and number operations only with a number field', () => {
    expect(groupFields('people', false).some((f) => f.key === 'office')).toBe(false);
    expect(groupFields('people', true).some((f) => f.key === 'office')).toBe(true);
    expect(groupFields('people', true).every((f) => f.type !== 'num')).toBe(true);
    expect(filterFields('people', false).some((f) => f.type === 'num')).toBe(true);
    expect(filterFields('people', false).some((f) => f.key === 'office')).toBe(false);
    expect(numberFields('hkai').map((f) => f.key)).toContain('avail');
    expect(opsFor('hkai').map((o) => o.id)).toContain('mean');
  });
  it('writes a filter chip and a group in words', () => {
    expect(filterText('people', { op: 'is', field: 'hasWeapon', value: true })).toBe('Έχει όπλο: Ναι');
    expect(filterText('people', { op: 'isNot', field: 'hasWeapon', value: false })).toBe('Έχει όπλο: όχι Όχι');
    expect(filterText('people', { op: 'oneOf', field: 'rank', values: ['ΣΤΡ', 'ΔΕΚ'] })).toBe('Βαθμός: ΣΤΡ, ΔΕΚ');
    expect(filterText('people', { op: 'between', field: 'inOn', lo: '2026-09-01', hi: '2026-09-30' })).toBe(
      'Μπήκε στη δύναμη: από 01/09/2026 ως 30/09/2026',
    );
    expect(filterText('people', { op: 'atLeast', field: 'monthMax', value: 3 })).toContain('τουλάχιστον 3');
    expect(dimText('duties', { field: 'day', by: 'month' })).toBe('μήνα');
    expect(dimText('people', { field: 'inOn', by: 'weekday' })).toBe('Μπήκε στη δύναμη (μέρα της εβδομάδας)');
    expect(dimText('people', { field: 'room' })).toBe('Θάλαμος');
  });
});

describe('the new question and the changes of the sentence', () => {
  it('starts with the people, counted, no group, this month up to today', () => {
    expect(newQuery(TODAY)).toEqual({
      source: 'people',
      range: { from: '2026-10-01', to: TODAY },
      measure: { kind: 'count' },
    });
    ok(newQuery(TODAY));
  });
  it('every change gives a question the engine accepts', () => {
    let q = Q();
    q = withDim(q, 0, 'room');
    q = withDim(q, 1, 'rank');
    ok(q);
    expect(q.by).toEqual([{ field: 'room' }, { field: 'rank' }]);
    q = withDim(q, 0, 'inOn');
    expect(q.by?.[0]).toEqual({ field: 'inOn', by: 'day' });
    q = withDimBy(q, 0, 'month');
    expect(q.by?.[0]).toEqual({ field: 'inOn', by: 'month' });
    ok(q);
    q = withDim(q, 0, '');
    expect(q.by).toEqual([{ field: 'rank' }]);
    expect(withDim(Q(), 1, 'rank')).toEqual(Q()); // no second group before the first
    q = withFilter(q, { op: 'is', field: 'hasWeapon', value: true });
    q = withFilter(q, { op: 'is', field: 'hasWeapon', value: false });
    expect(q.filters).toHaveLength(1);
    ok(q);
    expect(withoutFilter(q, 0).filters).toBeUndefined();
    expect(withRange(q, { from: '2026-01-01', to: TODAY }).range.from).toBe('2026-01-01');
  });
  it('an operation: count, distinct, a number field, a share', () => {
    const base = Q({ source: 'hkai' });
    expect(withOp(base.measure, 'distinct', 'hkai')).toEqual({ kind: 'distinct', field: '$who' });
    const mean = withOp(base.measure, 'mean', 'hkai');
    expect(mean.kind).toBe('mean');
    expect(numFieldOf(mean)).toBe(numberFields('hkai')[0].key);
    ok({ ...base, measure: mean });
    expect(withNumField(mean, 'avail')).toEqual({ kind: 'mean', field: 'avail' });
    const share = withOp(mean, 'shareCol', 'hkai');
    expect(share).toEqual({ kind: 'shareCol', of: { kind: 'count' } });
    expect(withOp(share, 'count', 'hkai')).toEqual({ kind: 'count' });
    ok({ ...Q(), measure: withOp({ kind: 'count' }, 'diffMean', 'people') });
  });
  it('another source drops the groups, filters and number field it does not have', () => {
    const q = withFilter(withDim(Q(), 0, 'room'), { op: 'is', field: 'hasWeapon', value: true });
    const hk = withSource({ ...q, measure: { kind: 'mean', field: 'monthMax' } }, 'hkai', false);
    expect(hk.source).toBe('hkai');
    expect(hk.by).toBeUndefined();
    expect(hk.filters).toBeUndefined();
    expect(hk.measure).toEqual({ kind: 'count' });
    ok(hk);
    const st = withSource(q, 'status', false);
    ok(st);
    // «Γραφείο» stays only where the scope is «Όλη η Μονάδα»
    const off = withDim(Q(), 0, 'office');
    expect(withSource(off, 'cadre', false).by).toBeUndefined();
    expect(withSource(off, 'cadre', true).by).toEqual([{ field: 'office' }]);
  });
});

describe('which charts fit', () => {
  const byRoom = Q({ by: [{ field: 'room' }] });
  const byDay = Q({
    source: 'duties',
    by: [{ field: 'day', by: 'day' }],
    range: { from: '2026-10-01', to: '2026-10-31' },
  });
  const states = (q: Query, chart: Parameters<typeof kindButtons>[1] = 'auto') =>
    Object.fromEntries(kindButtons(q, chart).map((b) => [b.id, [b.on, b.off, b.suggested]]));
  it('no group: only a number and the table; the table is the only button that fits', () => {
    const b = kindButtons(Q(), 'auto');
    expect(b.map((x) => x.id)).toEqual([
      'columns',
      'stacked',
      'stacked100',
      'line',
      'small',
      'dist',
      'map',
      'table',
      'colour',
      'dots',
      'pie',
    ]);
    // a distribution fits «Στρατιώτες»? no: the list of people itself is not counted by person
    expect(b.filter((x) => !x.off).map((x) => x.id)).toEqual(['table']);
    expect(shownKind(Q(), 'auto')).toBe('tiles');
    expect(b.find((x) => x.id === 'columns')?.tip).toBe('Στήλες: διάλεξε μια ομάδα (ανά …)');
  });
  it('one list group: columns (suggested), table; one date group: lines; a day map only inside one month', () => {
    expect(states(byRoom).columns).toEqual([true, false, true]);
    expect(states(byRoom).line[1]).toBe(true);
    expect(noFit(byRoom, 'line')).toBe('Γραμμές: ανά μέρα, εβδομάδα ή μήνα');
    expect(noFit(byRoom, 'stacked')).toBe('Σε σωρούς: χρειάζεται δεύτερη ομάδα');
    expect(shownKind(byRoom, 'auto')).toBe('bars');
    expect(states(byDay).line).toEqual([true, false, true]);
    expect(states(byDay).map[1]).toBe(false);
    expect(noFit({ ...byDay, range: { from: '2026-09-15', to: '2026-10-15' } }, 'map')).toBe(
      'Χάρτης: μια ομάδα ανά μέρα, μέσα σε έναν μήνα',
    );
    expect(noFit({ ...byDay, by: [{ field: 'day', by: 'weekday' }] }, 'line')).not.toBeNull();
  });
  it('two groups: stacks and columns; stacks need a sum, not a mean', () => {
    const two = Q({ by: [{ field: 'room' }, { field: 'rank' }] });
    expect(noFit(two, 'stacked')).toBeNull();
    expect(shownKind(two, 'auto')).toBe('table');
    expect(shownKind(two, 'stacked')).toBe('stacked');
    expect(noFit({ ...two, measure: { kind: 'diffMean' } }, 'stacked')).toBe(
      'Σε σωρούς: μόνο για πλήθος, διαφορετικά άτομα ή άθροισμα',
    );
  });
  it('a chart the question no longer fits falls back to the suggested one; the pie fits one group of counts', () => {
    expect(shownKind(byRoom, 'line')).toBe('bars');
    expect(shownKind(Q(), 'columns')).toBe('tiles');
    const pie = kindButtons(byRoom, 'auto').find((b) => b.id === 'pie');
    expect(pie).toMatchObject({ off: false, on: false });
    expect(shownKind(byRoom, 'pie')).toBe('pie');
  });
  it('the title and the unit follow the question', () => {
    expect(titleOf(byRoom)).toBe('Πόσοι στρατιώτες, ανά «Θάλαμος»');
    expect(titleOf(Q({ source: 'hkai', measure: { kind: 'mean', field: 'avail' } }))).toBe('Διαθέσιμοι (μέσος όρος)');
    expect(unitOf(byRoom)).toBe('στρατιώτες');
    expect(unitOf({ ...byRoom, measure: { kind: 'shareTotal' } })).toBe('%');
    expect(sentenceText(withFilter(byRoom, { op: 'is', field: 'hasWeapon', value: true }))).toBe(
      'Πόσοι στρατιώτες, ανά «Θάλαμος», από 01/10 ως 15/10, μόνο Έχει όπλο: Ναι',
    );
  });
});

describe('the table as the series of a chart', () => {
  const q = Q({ by: [{ field: 'room' }, { field: 'rank' }], range: { from: '2026-10-01', to: '2026-10-31' } });
  const t = tableOf(q);
  it('one series for each column, one value for each row', () => {
    const s = shape(t);
    expect(s.categories).toEqual(t.rows.map((r) => r.label));
    expect(s.series).toHaveLength(t.cols.length);
    expect(s.series[0].values).toEqual(t.rows.map((_, i) => t.cells[i][0]));
    expect(s.keys).toEqual(s.series.map((x) => x.key));
    expect(hasData(t)).toBe(true);
  });
  it('ranked bars: the biggest first, and the press goes back to the row of the table', () => {
    const one = Q({ by: [{ field: 'room' }], range: q.range });
    const t1 = tableOf(one);
    const { rows, at } = barRows(one, t1);
    expect(rows.map((r) => r.value)).toEqual([...rows.map((r) => r.value)].sort((a, b) => b - a));
    const cell = cellOfPick(one, t1, 'bars', { category: rows[0].label, index: 0, value: rows[0].value }, at);
    expect(cell).toEqual({ i: at[0], j: 0 });
    expect(t1.rows[at[0]].label).toBe(rows[0].label);
  });
  it('a press on a column, on a day of the map and on the folded «Άλλα»', () => {
    const c = cellOfPick(q, t, 'stacked', { category: 'x', index: 1, seriesKey: shape(t).keys[1], value: 1 });
    expect(c).toEqual({ i: 1, j: 1 });
    expect(cellOfPick(q, t, 'stacked', { category: 'x', index: 99, seriesKey: 'a', value: 1 })).toBeNull();
    expect(cellOfPick(q, t, 'stacked', { category: 'x', index: 0, seriesKey: 'nope', value: 1 })).toBeNull();
    expect(cellOfPick(q, t, 'stacked', { category: 'x', index: 0, seriesKey: '__other', value: 1 })).toEqual({
      i: 0,
      j: FOLDED,
    });
    const days = Q({
      source: 'duties',
      by: [{ field: 'day', by: 'day' }],
      range: { from: '2026-10-01', to: '2026-10-31' },
    });
    const td = tableOf(days);
    const mv = monthValues(days, td);
    expect(mv).toMatchObject({ year: 2026, month: 10 });
    expect(mv.values).toHaveLength(31);
    const withDuty = mv.values.findIndex((v) => v != null && v > 0);
    if (withDuty >= 0) {
      const dc = cellOfPick(days, td, 'map', { category: '', index: withDuty, value: 1 });
      expect(td.rows[dc?.i ?? -1]?.key).toBe('2026-10-' + String(withDuty + 1).padStart(2, '0'));
    }
  });
});

describe('the people behind a number', () => {
  const s = fakeState(12);
  const q = Q({ by: [{ field: 'room' }], range: { from: '2026-10-01', to: '2026-10-31' } });
  const t = (() => {
    const r = runQuery(s, q);
    if (!r.ok) throw new Error(r.error);
    return r;
  })();
  it('gives rank and name from the `who` keys, once each, in name order', () => {
    const keys = whoKeysOf(t, { i: 0, j: 0 });
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    const rows = whoRows(s, keys);
    expect(rows).toHaveLength(keys.length);
    expect(rows.every((r) => r.name && r.key.startsWith('p:'))).toBe(true);
    expect([...rows].map((r) => r.name)).toEqual([...rows.map((r) => r.name)].sort(new Intl.Collator('el').compare));
    expect(whoKeysOf(t, { i: 0, j: WHOLE_ROW })).toEqual(keys);
    expect(cellTitle(q, t, { i: 0, j: 0 })).toBe('Θάλαμος: ' + t.rows[0].label);
    expect(cellTitle(Q(), tableOf(Q()), { i: 0, j: 0 })).toBe('Σύνολο');
  });
  it('a key with nobody behind it says so, a cadre key is read from the cadre list', () => {
    const c = { id: 'k1', rank: 'ΛΧΙΑΣ', hk: 'x', last: 'ΔΟΚΙΜΗ', first: 'ΜΑΡΙΑ', active: true };
    const rows = whoRows({ ...s, cadreList: [c] }, ['p:99999', 'c:' + c.id, 'c:nope']);
    expect(rows.find((r) => r.key === 'p:99999')?.name).toBe('(άγνωστος)');
    expect(rows.find((r) => r.key === 'c:nope')?.name).toBe('(άγνωστο στέλεχος)');
    expect(rows.find((r) => r.key === 'c:' + c.id)?.name).toBe(c.last + ' ' + c.first);
  });
});
