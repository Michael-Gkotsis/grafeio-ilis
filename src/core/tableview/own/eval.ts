// Computes a formula on the numbers of the lines of a table.
//
// Purpose: `compile(term, frame)` = a function from one line to its number, or null (no value).
// Does NOT: lay out, sort or close the table (plan.ts).
// Owner layer: core/tableview/own (pure).
// Why: a missing number stays missing and a division by 0 gives no value, never 0 or Infinity. What needs all the
//   rows («% του συνόλου», «Θέση στη σειρά» …) is made once, at the first line that asks.
// Covering test: test/tableview-own.test.ts.
import type { CellV } from '../types';
import type { Compare, Sign, Term } from './types';

/** The numbers of the lines a formula can look at (the cells of the columns that were asked). */
export interface Frame {
  /** Where each column is in the cells. */
  at: Map<string, number>;
  /** The lines that are not group lines, in the order shown. */
  rows: CellV[][];
  /** The lines the closing lines fold (days up to today). */
  fold: CellV[][];
  /** The «Σύνολο» line, or null when the table has none. */
  total: CellV[] | null;
}
/** The index of a line in `Frame.rows`, or a group line, or the «Σύνολο» line. */
export type Place = number | 'group' | 'total';
export type Fn = (cells: CellV[], place: Place) => number | null;

const finite = (v: number | null): number | null => (v !== null && Number.isFinite(v) ? v : null);

const SIGN: Record<Sign, (a: number, b: number) => number | null> = {
  plus: (a, b) => a + b,
  minus: (a, b) => a - b,
  times: (a, b) => a * b,
  div: (a, b) => (b === 0 ? null : a / b),
};
const COMPARE: Record<Compare, (a: number, b: number) => boolean> = {
  ge: (a, b) => a >= b,
  gt: (a, b) => a > b,
  le: (a, b) => a <= b,
  lt: (a, b) => a < b,
  eq: (a, b) => a === b,
  ne: (a, b) => a !== b,
};

const present = (l: (number | null)[]): number[] => l.filter((v): v is number => v !== null);
/** The sum of the values there are; null when there is none. */
export const sumOfValues = (l: (number | null)[]): number | null => {
  const n = present(l);
  return n.length ? n.reduce((a, b) => a + b, 0) : null;
};
const meanOf = (l: (number | null)[]): number | null => {
  const n = present(l);
  return n.length ? n.reduce((a, b) => a + b, 0) / n.length : null;
};
const once = <T>(make: () => T): (() => T) => {
  let v: { x: T } | undefined;
  return () => {
    v ??= { x: make() };
    return v.x;
  };
};
/** Without the noise of floating point, so equal values get the same place. */
const even = (v: number) => Math.round(v * 1e9) / 1e9;

function places(values: (number | null)[], dir: 'up' | 'down'): (number | null)[] {
  const sorted = present(values)
    .map(even)
    .sort((a, b) => (dir === 'up' ? a - b : b - a));
  // why from the end: the first place of a value is written last
  const first = new Map<number, number>();
  for (let i = sorted.length - 1; i >= 0; i--) first.set(sorted[i], i + 1);
  return values.map((v) => (v === null ? null : first.get(even(v))!));
}

function running(values: (number | null)[]): (number | null)[] {
  let sum = 0;
  return values.map((v) => {
    if (v === null) return null;
    sum += v;
    return sum;
  });
}

/** A term that looks at more than its own line. */
function wide(f: Extract<Term, { t: 'share' | 'avgAll' | 'run' | 'rank' }>, frame: Frame): Fn {
  const of = compile(f.of, frame);
  const over = (l: CellV[][]) => l.map((c, i) => of(c, i));
  if (f.t === 'avgAll') {
    const mean = once(() => meanOf(over(frame.fold)));
    return () => mean();
  }
  if (f.t === 'share') {
    const whole = once(() => (frame.total ? of(frame.total, 'total') : null) ?? sumOfValues(over(frame.rows)));
    return (cells, place) => {
      const v = of(cells, place);
      const all = whole();
      return v === null || !all ? null : finite(v / all);
    };
  }
  const list = once(() => (f.t === 'rank' ? places(over(frame.rows), f.dir) : running(over(frame.rows))));
  return (_cells, place) => (typeof place === 'number' ? list()[place] : null);
}

function choose(f: Extract<Term, { t: 'if' }>, frame: Frame): Fn {
  const [a, b, yes, no] = [f.a, f.b, f.yes, f.no].map((t) => compile(t, frame));
  const test = COMPARE[f.op];
  return (cells, place) => {
    const x = a(cells, place);
    const y = b(cells, place);
    if (x === null || y === null) return null;
    return (test(even(x), even(y)) ? yes : no)(cells, place);
  };
}

/** The function of a formula over `frame`. Its columns must be in `frame.at`. */
export function compile(f: Term, frame: Frame): Fn {
  if (f.t === 'num') return () => f.v;
  if (f.t === 'col') {
    const i = frame.at.get(f.id)!;
    return (cells) => {
      const v = cells[i];
      return typeof v === 'number' ? v : null;
    };
  }
  if (f.t === 'op') {
    const a = compile(f.a, frame);
    const b = compile(f.b, frame);
    const sign = SIGN[f.op];
    return (cells, place) => {
      const x = a(cells, place);
      const y = x === null ? null : b(cells, place);
      return x === null || y === null ? null : finite(sign(x, y));
    };
  }
  if (f.t === 'mean') {
    const parts = f.l.map((t) => compile(t, frame));
    return (cells, place) => finite(meanOf(parts.map((p) => p(cells, place))));
  }
  return f.t === 'if' ? choose(f, frame) : wide(f, frame);
}
