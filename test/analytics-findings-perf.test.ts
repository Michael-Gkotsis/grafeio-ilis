// L25.16: the three state rules of «Η εικόνα της Ίλης» on a year of 150 soldiers answer fast.
//
// Purpose: each rule ≤ the budget below (median of 5 runs after one warm-up), and the three together. Prints the numbers.
// Does NOT: check what the rules say (analytics-findings.test.ts).
// Why: the worker runs them after the first paint of the home on a 2 GB RAM Atom PC, one at a time, over the same loaded
//   state as every other question. Measured 16/12 on the cloud PC: 0.0, 1.7 and 0.5 ms; CI is 4–6× slower, so
//   each budget is far above that and still fails a rule that scans every day of the year for every soldier.
import { beforeAll, describe, expect, it } from 'vitest';
import { performance } from 'perf_hooks';
import { stateFindings } from '../src/core/analytics/findingsState';
import type { StateRule } from '../src/core/analytics/findingTypes';
import { RULE_DEFAULTS } from '../src/core/analytics/ruleDefs';
import type { AppState } from '../src/core/model/state';
import { benchState } from '../bench/state';

const END = '2026-12-15';
let big: AppState;
const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[xs.length >> 1];
function timed(rule: StateRule): number {
  const once = () => {
    const a = performance.now();
    stateFindings(rule, big, END, RULE_DEFAULTS[rule]);
    return performance.now() - a;
  };
  once();
  return median(Array.from({ length: 5 }, once));
}

describe('the findings rules on a year of 150 soldiers', () => {
  beforeAll(() => {
    big = benchState({ n: 150, days: 364, fut: 0, end: END });
  }, 240_000);
  it.each([
    ['emptyTomorrow', 10],
    ['roomMean', 30],
    ['noDuty', 30],
  ] as const)('%s ≤ %i ms', (rule, budget) => {
    const ms = timed(rule);
    console.log(`findings ${rule}: ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(budget);
  });
});
