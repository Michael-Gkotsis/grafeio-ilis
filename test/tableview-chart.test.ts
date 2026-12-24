// «Γράφημα»: what the chart of a table holds (model/chart.ts), on the real engine.
import { describe, expect, it } from 'vitest';
import { colById, runTable, type TableAnswer, type TableDef } from '../src/core/tableview';
import type { ChartLook } from '../src/core/tableview/chartLook';
import { chartOf, MAX_BARS, type Chart } from '../src/renderer/pages/tableview/model/chart';
import { bucketsOf } from '../src/renderer/pages/tableview/model/chartCount';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { TODAY, WHEN, world } from './support/tableview-world';
import { sampleViews } from './support/sample-views';

const state = world(60, 75);
const view = (id: string) => sampleViews(false).find((v) => v.id === id)!;

function run(def: TableDef): TableAnswer {
  const r = runTable(state, def, WHEN);
  if (!r.ok) throw new Error(r.error);
  return r;
}
/** The chosen column, and the bars as the first series reads them. */
const colOf = (c: Chart) => c.head!.chosen[0].id;
const barsOf = (c: Chart) => (c.kind === 'bars' ? c.rows.map((r) => ({ ...r, ...r.values[0] })) : []);
const colsIn = (c: Chart) => [...c.head!.chosen, ...c.head!.list].map((x) => x.id);
const why = (c: Chart, type: string) => c.head!.types.find((t) => t.type === type)?.why;
const only = (id: string): ChartLook => ({ cols: [{ id, slot: 1 }] });
function chart(def: TableDef, look: ChartLook = {}, edit?: (a: TableAnswer) => TableAnswer) {
  const cols = def.cols.map((id) => colById(state, id)!);
  const a = edit ? edit(run(def)) : run(def);
  const grid = gridOf(def, a, cols, TODAY);
  return { c: chartOf(def, a, grid, cols, look), a, grid };
}

const rooms: TableDef = {
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['str.total', 'str.present', 'str.kol', 'str.away', 'pd.duty', 'pd.per'],
  period: { k: 'month' },
};

describe('bars', () => {
  it('sorts from the largest, starts from the first or the sorted column and uses the table texts', () => {
    const def = view('month-duty-rooms').def;
    const first = chart(def).c;
    if (first.kind !== 'bars') throw new Error(first.kind);
    expect(colOf(first)).toBe('pd.men');
    const { c, grid } = chart({ ...def, sort: { col: 'pd.per', dir: 'down' } });
    if (c.kind !== 'bars') throw new Error(c.kind);
    expect(colOf(c)).toBe('pd.per');
    const values = barsOf(c).map((b) => b.value!);
    expect(values).toEqual([...values].sort((x, y) => y - x));
    const at = grid.cols.findIndex((x) => x.id === 'pd.per');
    expect(barsOf(c).map((b) => b.text).sort()).toEqual(grid.rows.map((r) => r.cells[at].text).sort());
  });
  it('the mean of a ratio column is the «Σύνολο» of the table, of a count the mean of the rows', () => {
    const def = view('month-duty-rooms').def;
    const { c, grid } = chart(def, only('pd.per'));
    const at = grid.cols.findIndex((x) => x.id === 'pd.per');
    const total = grid.ends.find((e) => e.key === 'total')!.cells[at].value as number;
    expect(c.kind === 'bars' && c.mean?.value).toBe(total);
    const counted = chart(def, only('pd.duty')).c;
    if (counted.kind !== 'bars') throw new Error(counted.kind);
    const mean = barsOf(counted).reduce((t, b) => t + b.value!, 0) / counted.rows.length;
    expect(counted.mean?.value).toBeCloseTo(mean, 0);
  });
  it('one row has no mean line', () => {
    const c = chart({ v: 1, row: { by: 'office' }, cols: ['str.present'], period: { k: 'today' } }).c;
    expect(c.kind === 'bars' && c.mean).toBeNull();
  });
  it('sorted by a column shows that column', () => {
    const c = chart({ ...rooms, sort: { col: 'pd.duty', dir: 'down' } }).c;
    expect(colOf(c)).toBe('pd.duty');
  });
  it('leaves out words, dates and group lines of soldiers, and cuts at 30 bars', () => {
    const def = view('month-duty-people').def;
    const { c } = chart(def, { type: 'bars', ...only('pd.duty') });
    if (c.kind !== 'bars') throw new Error(c.kind);
    expect(colsIn(c)).not.toContain('f.rank');
    expect(colsIn(c)).toContain('dt.last');
    expect(c.rows).toHaveLength(MAX_BARS);
    expect(c.more).toBeGreaterThan(0);
    expect(c.rows.every((b) => !b.key.startsWith('g'))).toBe(true);
    expect(c.rows[0].label).toMatch(/\.$/);
  });
  it('shows negative numbers', () => {
    const c = chart(view('month-duty-people').def, { type: 'bars', ...only('pd.diff') }).c;
    if (c.kind !== 'bars') throw new Error(c.kind);
    expect(barsOf(c).some((b) => b.value! < 0) || barsOf(c).some((b) => b.value! > 0)).toBe(true);
    expect(why(c, 'count')).toBeUndefined();
  });
});

describe('a comparison', () => {
  const pair = { ...rooms, cmp: { by: 'group' as const, ids: ['3', '1'], diff: true as const } };
  it('draws the compared rooms in their order, with no mean and no bar for the difference', () => {
    const { c, grid } = chart(pair, { type: 'bars', ...only('str.total') });
    if (c.kind !== 'bars') throw new Error(c.kind);
    expect(c.rows.map((b) => b.label)).toEqual(['Θ3', 'Θ1']);
    expect(barsOf(c).map((b) => b.text)).toEqual(grid.rows.map((r) => r.cells[0].text));
    expect(c.mean).toBeNull();
  });
  it('of soldiers has one bar each and no «Πόσοι έκαναν»', () => {
    const ids = [state.people[4].id, state.people[1].id];
    const def: TableDef = { ...rooms, row: { by: 'person' }, cols: ['pd.duty'], cmp: { by: 'person', ids } };
    const { c } = chart(def);
    if (c.kind !== 'bars') throw new Error(c.kind);
    expect(c.rows).toHaveLength(2);
    expect(why(c, 'count')).toBeUndefined();
  });
  it('of periods has a bar for each period', () => {
    const list = [
      { k: 'back' as const, n: 1 },
      { k: 'back' as const, n: 0 },
    ];
    const def: TableDef = { ...rooms, row: { by: 'office' }, cols: ['pd.duty'], cmp: { by: 'period', list } };
    const { c, grid } = chart(def, { type: 'bars' });
    if (c.kind !== 'bars') throw new Error(c.kind);
    expect(c.rows.map((b) => b.label)).toEqual(grid.rows.map((r) => r.label));
    expect(c.rows).toHaveLength(2);
  });
});

describe('the line', () => {
  it('draws days up to the last with a number, with today marked', () => {
    const def = { ...view('month-days').def };
    const { c, grid } = chart(def);
    if (c.kind !== 'line') throw new Error(c.kind);
    expect(colOf(c)).toBe('str.present');
    expect(c.rows[0].label).toBe('01/12');
    expect(c.rows[c.today].label).toBe('15/12');
    expect(c.rows.at(-1)!.values[0].value).not.toBeNull();
    expect(c.rows.length).toBeLessThanOrEqual(grid.rows.length);
  });
  it('keeps a day with no number as a gap', () => {
    const def = { ...view('month-days').def };
    const { c } = chart(def, only('str.present'), (a) => ({
      ...a,
      rows: a.rows.map((r, i) => (i === 3 ? { ...r, cells: r.cells.map(() => null) } : r)),
    }));
    expect(c.kind === 'line' && c.rows[3].values[0].value).toBeNull();
  });
});

describe('«Πόσοι έκαναν»', () => {
  it('counts the soldiers for each number, and every soldier once', () => {
    const def = view('month-duty-people').def;
    const { c, grid } = chart(def);
    if (c.kind !== 'count') throw new Error(c.kind);
    const men = grid.rows.filter((r) => r.pid !== undefined).length;
    expect(c.buckets.reduce((t, b) => t + b.n, 0)).toBe(men);
    expect(c.means).toContain('0, 1, 2…');
    expect(why(c, 'count')).toBe('');
  });
  it('folds a long tail into «7+» and wide values into equal groups', () => {
    const tail = [...Array(40).fill(1), 2, 3, 12];
    expect(bucketsOf(tail).map((b) => b.label)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7+']);
    expect(bucketsOf(tail).at(-1)!.n).toBe(1);
    const wide = bucketsOf(Array.from({ length: 30 }, (_, i) => i));
    expect(wide[0].label).toBe('0–4');
    expect(wide[1].label).toBe('5–9');
    expect(wide.reduce((t, b) => t + b.n, 0)).toBe(30);
    expect(wide.length).toBeLessThanOrEqual(10);
  });
  it('is not offered for decimals', () => {
    const c = chart(view('month-duty-people').def, { type: 'count', ...only('pd.diff') }).c;
    expect(c.kind).toBe('bars');
    expect(why(c, 'count')).toBeUndefined();
  });
});

describe('«Σε κομμάτια»', () => {
  const today: TableDef = { ...view('today-rooms').def };
  const total: ChartLook = { type: 'stack', ...only('str.total') };
  it('the three parts add up to the strength, in the order of the table', () => {
    const { c, grid } = chart(today, total);
    if (c.kind !== 'stack') throw new Error(c.kind);
    expect(c.series.map((p) => p.id)).toEqual(['str.present', 'str.kol', 'str.away']);
    expect(c.means).toBe('Παρόντες + Κωλυόμενοι + Απόντες');
    expect(c.rows.map((r) => r.key)).toEqual(grid.rows.map((r) => r.key));
    expect(c.rows.every((r) => r.total!.value === r.values.reduce((t, p) => t + p.value!, 0))).toBe(true);
  });
  it('is off until pressed', () => {
    const c = chart(today, only('str.total')).c;
    expect(c.kind).toBe('bars');
    expect(why(c, 'stack')).toBe('');
  });
  it('is not offered when a part is not asked or a row does not add up', () => {
    const less = chart({ ...today, cols: today.cols.filter((x) => x !== 'str.kol') }, total).c;
    expect(less.kind).toBe('bars');
    expect(why(less, 'stack')).toContain('Θέλει δύο στήλες');
    const wrong = chart(today, total, (a) => ({
      ...a,
      rows: a.rows.map((r, i) => (i ? r : { ...r, cells: [(r.cells[0] as number) + 1, ...r.cells.slice(1)] })),
    })).c;
    expect(wrong.kind).toBe('bars');
    expect(why(wrong, 'stack')).not.toBe('');
  });
});

describe('nothing to draw', () => {
  it('says why when no column is a number', () => {
    const c = chart({ v: 1, row: { by: 'person' }, cols: ['f.rank'], period: { k: 'today' } }).c;
    expect(c).toMatchObject({ kind: 'none', why: 'Ο πίνακας δεν έχει στήλη με αριθμούς.' });
  });
  it('says why when a column has no number', () => {
    const c = chart(rooms, only('pd.duty'), (a) => ({
      ...a,
      rows: a.rows.map((r) => ({ ...r, cells: r.cells.map(() => null) })),
    })).c;
    expect(c.kind).toBe('none');
  });
});
