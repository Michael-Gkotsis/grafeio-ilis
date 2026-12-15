// L25.2: a year of duties and statuses of 150 soldiers answers one question fast.
//
// Purpose: one query over 1 year, by month × one more field, ≤ 100 ms (median of 5 runs after one warm-up) for the
//   duties, statuses and exits. Prints the numbers.
// Does NOT: check the numbers (analytics-query.test.ts, analytics-property.test.ts).
// Why: the screen asks again at every change of a choice, on a 2 GB RAM Atom PC. Measured 15/12: 9–10 ms on the
//   cloud PC (the plan's budget is 50 ms there), 65–160 ms on the CI runner BEFORE the person fields stopped being
//   copied into every row (CI is 4–6× slower than the cloud PC). 100 ms holds on CI and still fails a 2× slowdown.
import { beforeAll, describe, expect, it } from 'vitest';
import { performance } from 'perf_hooks';
import { runQuery } from '../src/core/analytics/query';
import type { Query } from '../src/core/analytics/types';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const END = '2026-12-31';
const RANGE = { from: '2026-01-01', to: END };
let big: AppState;

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1];
function timed(q: Query): { ms: number; cells: number; total: number } {
  const once = () => {
    const a = performance.now();
    const r = runQuery(big, q);
    return { ms: performance.now() - a, r };
  };
  once(); // warm-up
  const runs = Array.from({ length: 5 }, once);
  const r = runs[0].r;
  if (!r.ok) throw new Error(r.error);
  return { ms: median(runs.map((x) => x.ms)), cells: r.cells.flat().length, total: r.total };
}

describe('the query engine on a year of 150 soldiers', () => {
  beforeAll(() => {
    big = benchState({ n: 150, days: 364, fut: 0, end: END });
  }, 240_000);

  it.each([
    ['duties by month × room', { source: 'duties', by: [{ field: 'day', by: 'month' }, { field: 'room' }] }],
    [
      'duties by month × service (filled)',
      {
        source: 'duties',
        filters: [{ op: 'is', field: 'filled', value: true }],
        by: [{ field: 'day', by: 'month' }, { field: 'service' }],
      },
    ],
    ['statuses by month × type', { source: 'status', by: [{ field: 'from', by: 'month' }, { field: 'type' }] }],
    ['exits by month × room', { source: 'exits', by: [{ field: 'day', by: 'month' }, { field: 'room' }] }],
  ] as [string, Partial<Query>][])('%s ≤ 100 ms', (name, q) => {
    const r = timed({ range: RANGE, measure: { kind: 'count' }, ...q } as Query);
    console.log(`analytics perf: ${name}: ${r.ms.toFixed(1)} ms, ${r.cells} cells, ${r.total} rows`);
    expect(r.total).toBeGreaterThan(100);
    expect(r.ms).toBeLessThan(100);
  });

  it('ΗΚΑΙ of a year (one hkaiCounts per day) and three day-measures over 90 days: printed, ΗΚΑΙ ≤ 600 ms', () => {
    const h = timed({
      source: 'hkai',
      range: RANGE,
      measure: { kind: 'sum', field: 'total' },
      by: [{ field: 'day', by: 'month' }],
    });
    console.log(`analytics perf: hkai year by month: ${h.ms.toFixed(1)} ms`);
    expect(h.ms).toBeLessThan(600);
    const m = timed({
      source: 'metrics',
      range: { from: '2026-10-02', to: END },
      filters: [{ op: 'oneOf', field: 'metricId', values: ['str.total', 'str.away', 'cat.out'] }],
      measure: { kind: 'mean', field: 'value' },
      by: [{ field: 'metric' }],
    });
    console.log(`analytics perf: 3 metrics x 90 days: ${m.ms.toFixed(1)} ms`);
  });
});
