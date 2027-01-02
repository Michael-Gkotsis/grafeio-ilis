// A warned last choice of the fill is not a broken rule: a recent holiday, and the limit of duties when nobody else can.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/shared/domain';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { fakeState } from './fixtures';

// Saturdays of two weeks in a row, and the day before the second one
const SAT1 = '2026-12-05';
const FRI = '2026-12-11';
const SAT2 = '2026-12-12';

const base = (guards: AppState['guards']): AppState => {
  const s = fakeState(20);
  const people = s.people.map((p) => ({ ...p, post: null, si: 'Ι1' }));
  return { ...s, people, guards, rules: { ...s.rules, noConsecHol: true, restDays: 1 } };
};
/** Only man 3 can serve. */
const onlyThree = (s: AppState): AppState => ({
  ...s,
  caps: Object.fromEntries(s.people.filter((p) => p.id !== 3).map((p) => [p.id, { none: 'τεστ' }])) as AppState['caps'],
});
const limited = (s: AppState): AppState => ({ ...s, rules: { ...s.rules, dutyMax: 1, dutyMaxPer: 'month' } });

describe('ruleBreaks: the last choices of the fill', () => {
  it('a recent holiday alone is no break', () => {
    const s = base({ [SAT1]: { th1: 3 }, [SAT2]: { th2: 3 } });
    expect(ruleBreaks(s, [SAT1, SAT2])).toEqual([]);
  });
  it('a hard rule stays when he also did a holiday recently, and it is the reason shown', () => {
    const s = base({ [SAT1]: { th1: 3 }, [FRI]: { th1: 3 }, [SAT2]: { th2: 3 } });
    const r = ruleBreaks(s, [SAT2]);
    expect(r).toHaveLength(1);
    expect(r[0].why).toMatch(/ανάπαυση/);
  });
  it('over the limit of duties with nobody else to take the seat is no break', () => {
    const s = limited(onlyThree(base({ [SAT1]: { th1: 3 }, [FRI]: { th1: 3 } })));
    expect(ruleBreaks(s, [SAT1, FRI])).toEqual([]);
  });
  it('over the limit while somebody under it can take the seat is listed', () => {
    const s = limited(base({ [SAT1]: { th1: 3 }, [FRI]: { th1: 3 } }));
    expect(ruleBreaks(s, [FRI]).map((b) => b.why)).toEqual([expect.stringMatching(/όριο/)]);
  });
});
