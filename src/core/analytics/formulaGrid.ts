// The arithmetic of an own formula over a grid of groups: a value (or «no value») at every cell and every total.
//
// Purpose: `Vals` (cells, row totals, column totals, table total), `evalGrid` (a term over the values of its leaves),
//   `finish` (the end rounding: one decimal for a percent, two for the rest), `noneOf` (the «no value» mask).
// Does NOT: read rows, group or check a field (formulaRun.ts, ownFields.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: one tree is evaluated at the 4 kinds of place at once (cell, row total, column total, table total), each with
//   the numbers of ITS rows, so «υπηρεσίες ÷ άτομα» has the total 297 ÷ 134 and never the sum of the cells. A division
//   by 0 or an empty mean is `null` («no value», later «—»), never 0, and `null` goes through every calculation.
// Covering tests: test/analytics-formula.test.ts, test/analytics-formula-property.test.ts.
import type { Table, Term } from './types';

/** A number, or null = no value. */
export type V = number | null;
/** The values of one term at every place of the table. */
export interface Vals {
  cells: V[][];
  rows: V[];
  cols: V[];
  total: V;
}
/** Where the leaves get their values: a `Vals` for each leaf, and the days of the range. */
export interface GridEnv {
  leaf: (t: Extract<Term, { t: 'leaf' }>) => Vals;
  days: number;
  /** The size of the table: groups of rows and of columns. */
  nr: number;
  nc: number;
}
const mean = (xs: V[]): V => {
  const ys = xs.filter((x): x is number => x !== null);
  return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : null;
};
const calc = (op: Extract<Term, { t: 'op' }>['op'], a: V, b: V): V => {
  if (a === null || b === null) return null;
  let r: number;
  switch (op) {
    case 'plus':
      r = a + b;
      break;
    case 'minus':
    case 'diffFrom':
      r = a - b;
      break;
    case 'times':
      r = a * b;
      break;
    case 'div':
      r = b === 0 ? NaN : a / b;
      break;
    default:
      r = b === 0 ? NaN : (a / b) * 100; // pctOf
  }
  return Number.isFinite(r) ? r : null;
};
const fill = (env: GridEnv, v: V): Vals => ({
  cells: Array.from({ length: env.nr }, () => Array.from({ length: env.nc }, () => v)),
  rows: Array.from({ length: env.nr }, () => v),
  cols: Array.from({ length: env.nc }, () => v),
  total: v,
});
/**
 * The mean of `x` over the row groups: a cell and a column total take the mean of the cells of their column; a row
 * total and the table total take the mean of the row totals. With no groups (one row) it is the value itself.
 */
function averaged(x: Vals, env: GridEnv): Vals {
  const colMean = Array.from({ length: env.nc }, (_, j) => mean(x.cells.map((row) => row[j])));
  const rowMean = mean(x.rows);
  return {
    cells: Array.from({ length: env.nr }, () => colMean),
    rows: Array.from({ length: env.nr }, () => rowMean),
    cols: colMean,
    total: rowMean,
  };
}
/** The values of term `t` at every place. Not rounded: round once at the end with `finish`. */
export function evalGrid(t: Term, env: GridEnv): Vals {
  switch (t.t) {
    case 'leaf':
      return env.leaf(t);
    case 'days':
      return fill(env, env.days);
    case 'num':
      return fill(env, t.v);
    case 'avg':
      return averaged(evalGrid(t.of, env), env);
    case 'op': {
      const a = evalGrid(t.a, env);
      const b = evalGrid(t.b, env);
      return {
        cells: a.cells.map((row, i) => row.map((x, j) => calc(t.op, x, b.cells[i][j]))),
        rows: a.rows.map((x, i) => calc(t.op, x, b.rows[i])),
        cols: a.cols.map((x, j) => calc(t.op, x, b.cols[j])),
        total: calc(t.op, a.total, b.total),
      };
    }
  }
}
/** The end rounding of the whole tree: a percent (`pctOf` at the root) to one decimal, everything else to two. */
export function finish(t: Term, v: V): V {
  if (v === null) return null;
  const k = t.t === 'op' && t.op === 'pctOf' ? 10 : 100;
  return Math.round(v * k) / k + 0; // + 0: a rounded -0 is 0
}
const num0 = (v: V): number => (v === null ? 0 : v);
/** The numbers of a table from the finished values (no value = 0) and the mask of the places that have none. */
export function tableValues(t: Term, x: Vals): Pick<Table, 'cells' | 'rowTotals' | 'colTotals' | 'total' | 'none'> {
  const f = (v: V): V => finish(t, v);
  return {
    cells: x.cells.map((row) => row.map((v) => num0(f(v)))),
    rowTotals: x.rows.map((v) => num0(f(v))),
    colTotals: x.cols.map((v) => num0(f(v))),
    total: num0(f(x.total)),
    none: {
      cells: x.cells.map((row) => row.map((v) => v === null)),
      rowTotals: x.rows.map((v) => v === null),
      colTotals: x.cols.map((v) => v === null),
      total: x.total === null,
    },
  };
}
