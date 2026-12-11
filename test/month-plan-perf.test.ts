// The wall-clock check of test/month-plan.test.ts (look-ahead plan of the month, main #508, #522): the plan for 400 people
// stays under its time limit. Moved here unchanged so it runs in the `perf` project (one file at a time, nothing else
// running), where its milliseconds mean something; the behaviour checks stay in test/month-plan.test.ts. Only fake names.
import { describe, it, expect } from 'vitest';
import { monthRange } from '../src/core/cadre/monthFill';
import { monthPlan } from '../src/shared/rules';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

// the same month as test/month-plan.test.ts (its scenario, copied)
const T = '2026-11-28';
const leave = (id: string, pid: number, from: string, to: string): Status =>
  ({ id, pid, type: 'LEAVE', kind: 'Κανονική', from, fromTime: '06:00', to, toTime: '06:00' }) as never;
function scenario(): AppState {
  const s = fakeState(36);
  const statuses: Status[] = [];
  for (let p = 1; p <= 16; p++) statuses.push(leave('a' + p, p, '2026-12-18', '2026-12-28'));
  for (let p = 17; p <= 32; p++) statuses.push(leave('b' + p, p, '2026-12-28', '2027-01-07'));
  return { ...s, statuses, rules: { ...s.rules, restDays: 0, noConsecHol: false, numRest: 0 } };
}
const DEC = monthRange(scenario(), 'next', T).dates;

describe('Ματιά μπροστά', () => {
  it('το σχέδιο είναι γρήγορο (μία φορά ανά μήνα): 400 άτομα', () => {
    const big = fakeState(400);
    const t = Date.now();
    monthPlan(big, DEC);
    expect(Date.now() - t).toBeLessThan(500);
  });
});
