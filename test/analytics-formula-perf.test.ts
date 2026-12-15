// L25.7: an own measure on the day numbers is not much slower than the plain measure it is made of.
//
// Purpose: «Ένοπλοι ÷ Σε δύναμη (%)» by day over 31 days (metrics source) against the plain sum by day of the same
//   rows; budget: at most 1.5 times the plain one + 20 ms (median of 5 runs after one warm-up). Prints both times.
// Does NOT: check the numbers (analytics-formula.test.ts).
// Why: the screen asks again at every change; the formula must not double the work of a cell.
import { performance } from 'perf_hooks';
import { beforeAll, describe, expect, it } from 'vitest';
import { runQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const RANGE = { from: '2026-12-01', to: '2026-12-31' };
let state: AppState;
const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1];
function timed(q: Query): number {
  const once = () => {
    const a = performance.now();
    const r = runQuery(state, q);
    if (!r.ok) throw new Error(r.error);
    return performance.now() - a;
  };
  once();
  return median(Array.from({ length: 5 }, once));
}
const part = (id: string) => ({
  m: { kind: 'sum' as const, field: 'value' },
  only: [{ op: 'is' as const, field: 'metricId', value: id }],
});

describe('an own measure on 31 days of metrics', () => {
  beforeAll(() => {
    state = benchState({ n: 150, days: 60, fut: 0, end: '2026-12-31' });
  }, 240_000);
  it('≤ 1.5 × the plain measure + 20 ms', () => {
    const by = [{ field: 'day' }];
    const plain = timed({
      source: 'metrics',
      range: RANGE,
      by,
      filters: [{ op: 'oneOf', field: 'metricId', values: ['str.armed', 'str.total'] }],
      measure: { kind: 'sum', field: 'value' },
    });
    const formula = timed({
      source: 'metrics',
      range: RANGE,
      by,
      measure: { kind: 'formula', a: part('str.armed'), op: 'pct', b: part('str.total') },
    });
    console.log(
      `analytics perf: metrics 31 days by day: plain ${plain.toFixed(1)} ms, formula ${formula.toFixed(1)} ms`,
    );
    expect(formula).toBeLessThan(plain * 1.5 + 20);
  });
});
