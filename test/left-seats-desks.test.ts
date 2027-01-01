// biome-ignore-all format: dense test lines, like the other desk tests
// Step 3: the people desk takes a man out, the duty desk sees his seats, refills them, and every desk ends the same. Made-up data only.
import { describe, expect, it } from 'vitest';
import { maskChange } from '../src/core/org';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { makeWorld, settle, setGuard, view, type Pc } from './support/desk-sync-world';

const TODAY = '2026-12-16', D1 = '2026-12-17', D2 = '2026-12-20';
let n = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'y' + ++n };

/** A command as `runCmd` does it: applied, then only the parts of the areas this desk owns are kept. */
const run = (pc: Pc, cmd: Command) => {
  const m = maskChange(pc.org, pc.store.state, apply(pc.store.state, cmd, ctx).state);
  if (!m.ok) throw new Error(m.error);
  pc.store.commit(m.state);
};

describe('two desks: a man leaves, the duty desk fills his seats', () => {
  it('the leave leaves the seats, the duty desk lists and refills them, all desks equal', async () => {
    const w = await makeWorld();
    setGuard(w.d3, D1, { th1: 3 });
    setGuard(w.d3, D2, { th2: 3 });
    await settle(w);
    run(w.d2, { t: 'leaveStrength', pids: [3], on: TODAY, at: '00:00', why: 'μετάθεση' } as Command);
    expect(w.d2.store.state.guards[D1].th1).toBe(3); // masked: the duty desk owns the seat
    await settle(w);
    const broken = ruleBreaks(w.d3.store.state, [D1, D2]);
    expect(broken.map((x) => [x.date, x.key, x.why])).toEqual([[D1, 'th1', 'Εκτός δύναμης από 16/12'], [D2, 'th2', 'Εκτός δύναμης από 16/12']]);
    run(w.d3, { t: 'refillBroken', seats: broken.map((x) => ({ date: x.date, k: x.key })) } as Command);
    await settle(w);
    for (const pc of w.all) {
      expect(ruleBreaks(pc.store.state, [D1, D2])).toEqual([]);
      expect(Object.values(pc.store.state.guards[D1])).not.toContain(3);
    }
    expect(view(w.d2)).toEqual(view(w.main));
    expect(view(w.d3)).toEqual(view(w.main));
  }, 30000);
});
