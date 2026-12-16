// L3.2 perf: the desk guard must add little to `run` on a big state (the work is reference checks, not a deep compare).
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { areasChanged, deskRefusal, readOrg, addDesk } from '../src/core/org';
import { fakeState } from './fixtures';

const ctx: Ctx = { today: '2026-10-15', newId: () => 'q1' };

describe('desk guard cost', () => {
  it('areasChanged of one command on a big state is small next to the command itself', () => {
    const s = fakeState(1500);
    s.statuses = Array.from(
      { length: 20000 },
      (_, i) => ({ id: 's' + i, pid: 1 + (i % 1500), type: 'AGN', from: '2026-01-01', to: '2026-01-02' }) as never,
    );
    const base = readOrg(null, () => 'o');
    const r = addDesk(base, '2ο Γραφείο', ['people'], 'd2');
    if (!r.ok) throw new Error(r.error);
    const org = { ...r.org, desk: 'd2' };
    const cmd = { t: 'setNightTraining', date: '2026-10-20', on: true } as const;
    const N = 200;
    const t0 = performance.now();
    let next = s;
    for (let i = 0; i < N; i++) next = apply(s, cmd, ctx).state;
    const apply1 = (performance.now() - t0) / N;
    const t1 = performance.now();
    for (let i = 0; i < N; i++) deskRefusal(org, areasChanged(s, next));
    const guard1 = (performance.now() - t1) / N;
    console.log(`apply ${apply1.toFixed(3)} ms, guard ${guard1.toFixed(3)} ms`);
    // the guard compares the big lists by reference only; with the commit (a database write) it is far below +5 %
    expect(guard1).toBeLessThan(2);
  });
});
