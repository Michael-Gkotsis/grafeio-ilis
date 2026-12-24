// «Τύπος» of the chart: which type fits (model/chartTypes.ts), the stored choice (chartLook.ts) and several columns.
import { describe, expect, it } from 'vitest';
import { runTable, type TableDef } from '../src/core/tableview';
import { readChartLook, type ChartLook } from '../src/core/tableview/chartLook';
import { chartOf, type Chart } from '../src/renderer/pages/tableview/model/chart';
import { proposedType, typesOf, whyNot, type TypeFacts } from '../src/renderer/pages/tableview/model/chartTypes';
import { colOf } from '../src/renderer/pages/tableview/model/edit';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { TODAY, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

const state = world(60, 75);
const view = (id: string) => sampleViews(false).find((v) => v.id === id)!;

function chart(def: TableDef, look: ChartLook = {}): Chart {
  const answer = runTable(state, def, WHEN);
  if (!answer.ok) throw new Error(answer.error);
  const cols = def.cols.map((id) => colOf(state, def, id)!);
  return chartOf(def, answer, gridOf(def, answer, cols, TODAY), cols, look);
}
const why = (c: Chart, type: string) => c.head!.types.find((t) => t.type === type)!.why;
const cols = (...ids: string[]) => ids.map((id, i) => ({ id, slot: i + 1 }));

const rooms: TableDef = {
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['str.total', 'str.present', 'str.kol', 'str.away', 'pd.duty', 'pd.per'],
  period: { k: 'month' },
};
const facts: TypeFacts = {
  time: false,
  rows: 4,
  cols: 1,
  summable: true,
  negative: false,
  parts: false,
  overlap: false,
  countable: false,
  slices: 4,
};
const f = (patch: Partial<TypeFacts>): TypeFacts => ({ ...facts, ...patch });

describe('the rules', () => {
  it('«Στήλες»: up to 12 rows, days up to 31 with one column, never below zero', () => {
    expect(whyNot('columns', f({ rows: 12, cols: 4 }))).toBe('');
    expect(whyNot('columns', f({ rows: 13 }))).toContain('12');
    expect(whyNot('columns', f({ time: true, rows: 31 }))).toBe('');
    expect(whyNot('columns', f({ time: true, rows: 31, cols: 2 }))).not.toBe('');
    expect(whyNot('columns', f({ negative: true }))).not.toBe('');
  });
  it('a few rows that are not days or soldiers are proposed as «Στήλες»', () => {
    for (const rows of [2, 8]) expect(proposedType(f({ rows }))).toBe('columns');
    for (const rows of [1, 9]) expect(proposedType(f({ rows }))).toBe('bars');
    expect(proposedType(f({ rows: 4, negative: true }))).toBe('bars');
    expect(proposedType(f({ rows: 4, countable: true }))).toBe('bars');
    expect(proposedType(f({ rows: 4, men: true }))).toBe('bars');
  });
  it('«Μπάρες» always fits, «Γραμμή» only for time', () => {
    expect(whyNot('bars', f({ rows: 200, cols: 4, negative: true }))).toBe('');
    expect(whyNot('line', f({}))).not.toBe('');
    expect(whyNot('line', f({ time: true, cols: 4 }))).toBe('');
  });
  it('«Σε κομμάτια»: parts of a whole, or two counts; never percentages or means', () => {
    expect(whyNot('stack', f({}))).not.toBe('');
    expect(whyNot('stack', f({ parts: true }))).toBe('');
    expect(whyNot('stack', f({ cols: 2 }))).toBe('');
    expect(whyNot('stack', f({ cols: 2, summable: false }))).toContain('Ποσοστά');
    expect(whyNot('stack', f({ cols: 2, overlap: true }))).not.toBe('');
  });
  it('«Πίτα»: 2 to 5 rows of one count, or parts of one row or of the total', () => {
    expect(whyNot('pie', f({ rows: 5, slices: 5 }))).toBe('');
    expect(whyNot('pie', f({ rows: 6, slices: 6 }))).toBe('Η πίτα θέλει 2 ως 5 κομμάτια. Διάλεξε λιγότερες γραμμές.');
    expect(whyNot('pie', f({ rows: 1, slices: 1 }))).toContain('περισσότερες');
    expect(whyNot('pie', f({ rows: 8, cols: 3, slices: 3 }))).toBe('');
    expect(whyNot('pie', f({ rows: 1, parts: true, slices: 3 }))).toBe('');
    expect(whyNot('pie', f({ summable: false }))).toContain('ποσοστά');
    expect(whyNot('pie', f({ time: true, rows: 3, slices: 3 }))).not.toBe('');
    expect(whyNot('pie', f({ slices: 1 }))).not.toBe('');
  });
  it('«Πόσοι έκαναν» is a button only where it exists, and proposed above 30 soldiers', () => {
    expect(typesOf(f({})).map((t) => t.type)).toEqual(['columns', 'bars', 'line', 'stack', 'pie']);
    expect(typesOf(f({ countable: true })).map((t) => t.type)).toContain('count');
    expect(proposedType(f({ countable: true, rows: 31 }))).toBe('count');
    expect(proposedType(f({ countable: true, rows: 30 }))).toBe('bars');
    expect(proposedType(f({ time: true, cols: 3 }))).toBe('line');
  });
});

describe('the stored choice', () => {
  it('keeps what is good and drops the rest, and never throws', () => {
    const bad = {
      type: 'donut',
      cols: [{ id: 'a', slot: 1 }, { id: 'a', slot: 2 }, { id: 'b', slot: 1 }, { id: 'c', slot: 9 }, 7, null],
      rowsOff: ['x', 3, 'x', ''],
      other: true,
    };
    expect(readChartLook(bad)).toEqual({ cols: [{ id: 'a', slot: 1 }], rowsOff: ['x'] });
    for (const x of [null, 1, 'x', [], { cols: 'a', rowsOff: {} }]) expect(readChartLook(x)).toEqual({});
    expect(readChartLook({ type: 'pie' })).toEqual({ type: 'pie' });
  });
});

describe('several columns', () => {
  it('a series keeps its colour when another goes', () => {
    const all = cols('str.present', 'str.kol', 'str.away');
    const c = chart(rooms, { type: 'columns', cols: all });
    expect(c.kind === 'columns' && c.series.map((s) => s.slot)).toEqual([1, 2, 3]);
    const less = chart(rooms, { type: 'columns', cols: [all[0], all[2]] });
    expect(less.kind === 'columns' && less.series.map((s) => s.slot)).toEqual([1, 3]);
  });
  it('one axis: a column of another unit cannot be added, and at most four', () => {
    const pct: TableDef = { ...rooms, cols: ['str.total', 'pd.duty', 'str.away', 'str.kol', 'str.present'] };
    const c = chart(pct, { cols: cols('str.total', 'pd.duty', 'str.away', 'str.kol') });
    expect(c.head!.list.map((x) => x.why)).toEqual(['Ως 4 στήλες']);
    const percent = chart({
      ...rooms,
      cols: ['str.present', 'own:pctaaa'],
      own: [
        {
          id: 'own:pctaaa',
          name: 'Ποσοστό απόντων',
          kind: 'pct',
          f: { t: 'op', op: 'div', a: { t: 'col', id: 'str.present' }, b: { t: 'col', id: 'str.present' } },
          show: 'pct',
          dec: 1,
          end: 'same',
        },
      ],
    });
    expect(percent.head!.list.find((x) => x.id === 'own:pctaaa')?.why).toBe('Έχει άλλη μονάδα (%)');
  });
  it('bars sort by the first column and have no mean line', () => {
    const c = chart(rooms, { type: 'bars', cols: cols('pd.duty', 'str.total') });
    if (c.kind !== 'bars') throw new Error(c.kind);
    const first = c.rows.map((r) => r.values[0].value!);
    expect(first).toEqual([...first].sort((x, y) => y - x));
    expect(c.mean).toBeNull();
  });
  it('stacks two counts with their total', () => {
    const c = chart(rooms, { type: 'stack', cols: cols('str.present', 'str.kol') });
    if (c.kind !== 'stack') throw new Error(c.kind);
    expect(c.rows.every((r) => r.total!.value === r.values[0].value! + r.values[1].value!)).toBe(true);
    const both = chart(rooms, { type: 'stack', cols: cols('str.total', 'str.kol') });
    expect(both.kind).toBe('bars');
  });
  it('a line of two columns for days', () => {
    const def = view('month-days').def;
    const c = chart(def, { cols: cols('str.present', 'str.away') });
    expect(c.kind === 'line' && c.series).toHaveLength(2);
    expect(why(c, 'columns')).not.toBe('');
  });
});

describe('the rows', () => {
  it('can be left out; a type that no longer fits gives the proposed one', () => {
    const all = chart(rooms, { cols: cols('str.total') });
    const keys = all.head!.rows.map((r) => r.key);
    const two = chart(rooms, { type: 'pie', cols: cols('str.total'), rowsOff: keys.slice(2) });
    if (two.kind !== 'pie') throw new Error(two.kind);
    expect(two.slices).toHaveLength(2);
    expect(two.slices.map((s) => s.value)).toEqual([...two.slices.map((s) => s.value)].sort((a, b) => b! - a!));
    expect(two.head.rows.filter((r) => r.on)).toHaveLength(2);
    if (keys.length > 5) expect(chart(rooms, { type: 'pie', cols: cols('str.total') }).kind).toBe('bars');
  });
  it('«Καμία» says so and keeps the list', () => {
    const keys = chart(rooms).head!.rows.map((r) => r.key);
    const c = chart(rooms, { rowsOff: keys });
    expect(c).toMatchObject({ kind: 'none', why: 'Δεν διάλεξες καμία γραμμή.' });
    expect(c.head!.rows).toHaveLength(keys.length);
  });
  it('a pie of one row has one piece for each column', () => {
    const keys = chart(rooms).head!.rows.map((r) => r.key);
    const one = (key: string) =>
      chart(rooms, { type: 'pie', cols: cols('str.total'), rowsOff: keys.filter((k) => k !== key) });
    // a room with somebody away or prevented: two pieces at least
    const key = keys.find((k) => one(k).kind === 'pie')!;
    const c = one(key);
    if (c.kind !== 'pie') throw new Error(c.kind);
    expect(c.slices.map((s) => s.col).every((id) => ['str.present', 'str.kol', 'str.away'].includes(id))).toBe(true);
    expect(c.slices.every((s) => s.row === key)).toBe(true);
  });
  it('a pie of several columns over all rows is of the total', () => {
    const c = chart(rooms, { type: 'pie', cols: cols('str.present', 'str.kol', 'str.away') });
    if (c.kind !== 'pie') throw new Error(c.kind);
    expect(c.name).toBe('Σύνολο');
    expect(c.slices.every((s) => s.row === 'total')).toBe(true);
  });
});
