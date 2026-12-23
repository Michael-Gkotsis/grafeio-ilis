// «Δική μου γραμμή» out of the screen: the Excel cells and their formats, the sheet «ΤΙ ΣΗΜΑΙΝΕΙ», the paper of a form
// and the choice of the chart.
import { describe, expect, it } from 'vitest';
import { colById, type OwnRow, type OwnRowKind, runTable, type TableDef, type Term } from '../src/core/tableview';
import type { ChartLook } from '../src/core/tableview/chartLook';
import { ownRowMeanings } from '../src/core/tableview/meanings';
import { paperGrid } from '../src/core/tableview/paper';
import { chartOf } from '../src/renderer/pages/tableview/model/chart';
import { flipRow } from '../src/renderer/pages/tableview/model/chartData';
import { gridOf } from '../src/renderer/pages/tableview/model/grid';
import { outSheet } from '../src/renderer/pages/tableview/model/out';
import { TODAY, WHEN, world } from './support/tableview-world';

const state = world(60, 75);
const c = (id: string): Term => ({ t: 'col', id });
const BASE: TableDef = {
  v: 1,
  row: { by: 'group', key: 'room' },
  cols: ['str.total', 'str.present', 'pd.per'],
  period: { k: 'month' },
};
const run = (def: TableDef) => {
  const a = runTable(state, def, WHEN);
  if (!a.ok) throw new Error(a.error);
  return a;
};
const [first, second] = run(BASE).rows.map((r) => r.key);
const mine = (kind: OwnRowKind, f: Term, id = 'row:aaaaaa', name = 'Δύο θάλαμοι'): OwnRow => ({ id, name, kind, f });
const added = mine('sum', { t: 'op', op: 'plus', a: c(first), b: c(second) });
const diff = mine('diff', { t: 'op', op: 'minus', a: c(second), b: c(first) }, 'row:bbbbbb', 'Διαφορά');
const ratio = mine('free', { t: 'op', op: 'div', a: c(first), b: c(second) }, 'row:cccccc', 'Λόγος');
const def: TableDef = { ...BASE, ownRows: [added, diff, ratio] };

const colsOf = (d: TableDef) => d.cols.map((id) => colById(state, id)!);
const gridFor = (d: TableDef) => gridOf(d, run(d), colsOf(d), TODAY);

describe('the Excel', () => {
  const answer = run(def);
  const grid = gridFor(def);
  const sheet = outSheet({ title: 'Δοκιμή', state, def, answer, moment: WHEN, grid, cols: colsOf(def) }, true);

  it('has the own rows after the rows and before the closing lines, with the numbers of the page', () => {
    const names = sheet.rows.map((r) => r[0]);
    const at = answer.rows.length;
    expect(names.slice(at, at + 3)).toEqual(['Δύο θάλαμοι', 'Διαφορά', 'Λόγος']);
    // the «Σύνολο» is apart: it closes the table
    expect(names).toHaveLength(at + 3);
    expect(sheet.total).toBeDefined();
    const [a, b] = sheet.rows;
    expect(sheet.rows[at][1]).toBe((a[1] as number) + (b[1] as number));
  });

  it('writes a difference with its sign and a free ratio with two decimals', () => {
    const at = answer.rows.length;
    const d = (sheet.rows[1][1] as number) - (sheet.rows[0][1] as number);
    expect(sheet.rows[at + 1][1]).toBe(d);
    expect(grid.mine![1].cells[0].text.startsWith(d < 0 ? '−' : d > 0 ? '+' : '0')).toBe(true);
    expect(grid.mine![2].cells[0].text).toMatch(/^\d+(,\d\d)?$/);
    const exact = (sheet.rows[0][1] as number) / (sheet.rows[1][1] as number);
    if (!Number.isInteger(exact)) expect(grid.mine![2].cells[0].text).toMatch(/,\d\d$/);
    expect(sheet.formats).toHaveLength(sheet.rows.length);
  });

  it('says each formula in the sheet «ΤΙ ΣΗΜΑΙΝΕΙ»', () => {
    const rows = ownRowMeanings(def, answer);
    expect(rows.map((r) => r[0])).toEqual(['Δύο θάλαμοι', 'Διαφορά', 'Λόγος']);
    expect(rows.every((r) => r.length === 4 && r[2].length > 0)).toBe(true);
    expect(sheet.meanings!.slice(-3)).toEqual(rows);
  });

  it('is as before for a table with no own rows', () => {
    const plain = outSheet(
      { title: 'Δοκιμή', state, def: BASE, answer: run(BASE), moment: WHEN, grid: gridFor(BASE), cols: colsOf(BASE) },
      true,
    );
    expect(plain.rows).toHaveLength(sheet.rows.length - 3);
    expect(plain.rows.slice(0, answer.rows.length)).toEqual(sheet.rows.slice(0, answer.rows.length));
  });
});

describe('the paper of a form', () => {
  it('has the own rows as lines, and as columns when the table is turned', () => {
    const up = paperGrid(state, def, WHEN);
    const names = up.rows.map((r) => r[0]);
    expect(names).toContain('Δύο θάλαμοι');
    expect(names.indexOf('Λόγος')).toBeLessThan(names.indexOf('Σύνολο'));
    const turned = paperGrid(state, { ...def, turned: true }, WHEN);
    expect(turned.heads).toContain('Δύο θάλαμοι');
    const at = turned.heads.indexOf('Δύο θάλαμοι');
    expect(turned.rows[0][at]).toBe(up.rows[names.indexOf('Δύο θάλαμοι')][1]);
  });
});

describe('the chart', () => {
  const chart = (d: TableDef, look: ChartLook) => {
    const a = run(d);
    return chartOf(d, a, gridOf(d, a, colsOf(d), TODAY), colsOf(d), look, '');
  };
  const barsOf = (d: TableDef, look: ChartLook) => {
    const made = chart(d, look);
    if (made.kind !== 'bars') throw new Error(made.kind);
    return made;
  };

  it('has an own row as one more bar, which the user can take out', () => {
    const look: ChartLook = { cols: [{ id: 'str.total', slot: 1 }] };
    const all = barsOf(def, look);
    expect(all.rows.map((r) => r.label)).toContain('Δύο θάλαμοι');
    const choice = all.head.rows.find((r) => r.key === added.id)!;
    expect(choice.on).toBe(true);
    const without = barsOf(def, { ...look, ...flipRow(look, all.head.rows, choice, false, false) });
    expect(without.rows.map((r) => r.label)).not.toContain('Δύο θάλαμοι');
    expect(without.rows).toHaveLength(all.rows.length - 1);
  });

  it('starts an own row off in a pie, and turns its rows off when it is turned on', () => {
    // a pie takes 2 to 5 slices: three rooms and the own row
    const rowsOff = run(BASE)
      .rows.slice(3)
      .map((r) => r.key);
    const look: ChartLook = { type: 'pie', cols: [{ id: 'str.total', slot: 1 }], rowsOff };
    const made = chart(def, look);
    const rows = made.head!.rows;
    const choice = rows.find((r) => r.key === added.id)!;
    expect(choice.on).toBe(false);
    expect(rows.find((r) => r.key === diff.id)!.why).toBe('Δεν είναι κομμάτι του συνόλου');
    const on = chart(def, { ...look, ...flipRow(look, rows, choice, true, true) }).head!.rows;
    expect(on.find((r) => r.key === added.id)!.on).toBe(true);
    expect(on.find((r) => r.key === first)!.on).toBe(false);
    expect(on.find((r) => r.key === second)!.on).toBe(false);
  });

  it('puts no own row on a line of days', () => {
    const days: TableDef = { v: 1, row: { by: 'day' }, cols: ['str.present'], period: { k: 'month' } };
    const [d1, d2] = run(days).rows.map((r) => r.key);
    const made = chart({ ...days, ownRows: [mine('sum', { t: 'op', op: 'plus', a: c(d1), b: c(d2) })] }, {});
    expect(made.head!.rows.some((r) => r.key === added.id)).toBe(false);
  });
});
