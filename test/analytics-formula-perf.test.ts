// L25.11: a formula of three sources over a year of 150 soldiers answers fast.
//
// Purpose: one year, a formula with 3 leaves from 3 sources by room, by day and by day × room, and one per-person field on the people
//   source with a mean by room: each ≤ 150 ms on CI (median of 5 runs after one warm-up). Prints the numbers.
// Does NOT: check the numbers (analytics-formula.test.ts, analytics-formula-property.test.ts).
// Why: the screen asks again at every change of a choice, on a 2 GB RAM Atom PC. The source rows are built once per run
//   (`cached`), the leaves are grouped in one pass each, and a tree is evaluated at all places at once.
//   Measured 15/12 on the cloud PC: 14–20 ms (the plan's budget is 30 ms there). CI is 4–6× slower than the cloud
//   PC (test/analytics-perf.test.ts), so the limit is 150 ms: it holds on CI and still fails a 2× slowdown there.
import { beforeAll, describe, expect, it } from 'vitest';
import { performance } from 'perf_hooks';
import { runQuery } from '../src/core/analytics/query';
import type { Query, Term } from '../src/core/analytics/types';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const END = '2026-12-31';
const RANGE = { from: '2026-01-01', to: END };
const LIMIT_MS = 150;
let big: AppState;

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1];
function timed(q: Query): { ms: number; total: number } {
  const once = () => {
    const a = performance.now();
    const r = runQuery(big, q);
    return { ms: performance.now() - a, r };
  };
  once(); // warm-up
  const runs = Array.from({ length: 5 }, once);
  const r = runs[0].r;
  if (!r.ok) throw new Error(r.error);
  return { ms: median(runs.map((x) => x.ms)), total: r.total };
}
const duties: Term = {
  t: 'leaf',
  source: 'duties',
  measure: { kind: 'count' },
  only: [{ op: 'is', field: 'filled', value: true }],
};
const exits: Term = { t: 'leaf', source: 'exits', measure: { kind: 'count' } };
const people: Term = { t: 'leaf', source: 'people', measure: { kind: 'count' } };
const notes: Term = { t: 'leaf', source: 'notes', measure: { kind: 'count' } };
/** Duties, exits and notes: all three have a day and a room. */
const three: Term = {
  t: 'op',
  op: 'div',
  a: { t: 'op', op: 'plus', a: duties, b: exits },
  b: { t: 'op', op: 'plus', a: notes, b: { t: 'num', v: 1 } },
};
const byRoom: Term = { t: 'op', op: 'div', a: { t: 'op', op: 'plus', a: duties, b: exits }, b: people };

describe('formulas on a year of 150 soldiers', () => {
  beforeAll(() => {
    big = benchState({ n: 150, days: 364, fut: 0, end: END });
  }, 240_000);

  it.each([
    ['3 leaves from 3 sources by room', byRoom, { by: [{ field: 'room' }] }],
    ['3 leaves from 3 sources by day', three, { by: [{ field: 'day', by: 'day' }] }],
    ['3 leaves from 3 sources by day × room', three, { by: [{ field: 'day', by: 'day' }, { field: 'room' }] }],
  ] as [string, Term, Partial<Query>][])('%s ≤ 150 ms (CI)', (name, expr, q) => {
    const r = timed({ source: 'duties', range: RANGE, measure: { kind: 'formula', expr }, ...q });
    console.log(`formula perf: ${name}: ${r.ms.toFixed(1)} ms`);
    expect(r.ms).toBeLessThan(LIMIT_MS);
  });

  it('a per-person field on the people source, mean by room ≤ 150 ms (CI)', () => {
    const load: Term = {
      t: 'op',
      op: 'div',
      a: duties,
      b: {
        t: 'op',
        op: 'minus',
        a: { t: 'days' },
        b: { t: 'leaf', source: 'status', measure: { kind: 'sum', field: 'days' } },
      },
    };
    const r = timed({
      source: 'people',
      range: RANGE,
      measure: { kind: 'mean', field: 'f:load' },
      by: [{ field: 'room' }],
      own: [{ key: 'f:load', label: 'Φόρτος', expr: load }],
    });
    console.log(`formula perf: own field mean by room: ${r.ms.toFixed(1)} ms`);
    expect(r.ms).toBeLessThan(LIMIT_MS);
  });
});
