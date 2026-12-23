// A form from a table with a row of the user AND time in columns: the paper has that row with a number in every step.
// (It stopped with «Cannot read properties of undefined (reading 'points')».)
import { describe, expect, it } from 'vitest';
import { runTable, type TableDef } from '../src/core/tableview';
import { paperGrid } from '../src/core/tableview/paper';
import { WHEN, world } from './support/tableview-world';

const state = world(60, 75);
const BASE: TableDef = {
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['str.total', 'pd.duty'],
  period: { k: 'range', from: '2026-11-01', to: '2026-12-31' },
  split: { col: 'pd.duty', step: 'month' },
};
const answer = runTable(state, BASE, WHEN);
if (!answer.ok) throw new Error(answer.error);
const [first, second] = answer.rows;
const DEF: TableDef = {
  ...BASE,
  ownRows: [
    {
      id: 'row:aaaaaa',
      name: 'Δύο θάλαμοι',
      kind: 'sum',
      f: { t: 'op', op: 'plus', a: { t: 'col', id: first.key }, b: { t: 'col', id: second.key } },
    },
  ],
};

describe('paper of an own row with time in columns', () => {
  it('writes the own row with the sum of its rows in every column, the steps too', () => {
    const g = paperGrid(state, DEF, WHEN);
    expect(g.problem).toBe('');
    const line = (name: string) =>
      g.rows
        .find((r) => r[0].startsWith(name))!
        .slice(1)
        .map(Number);
    const [a, b, own] = [first.label, second.label, 'Δύο θάλαμοι'].map(line);
    expect(own).toHaveLength(g.heads.length - 1);
    // the number of the period and one for each of the two months
    expect(own.length).toBeGreaterThanOrEqual(4);
    expect(own).toEqual(a.map((v, i) => v + b[i]));
    expect(own.slice(2).reduce((x, y) => x + y, 0)).toBeGreaterThan(0);
  });
});
