// The weapon numbers on a day with a man on a «Χαλαρά» armed seat.
//
// Purpose: «Χαλαρά» seats ask if their man is unarmed today, which reads the statuses and «Ποιος κάνει τι»: `weaponInfo`
//   (Οπλισμός, Αναλύσεις, Έντυπα) must hand them over. Without them every weapon page stopped with an error that day.
// Does NOT: test who may take the seat (test/pd1-loose.test.ts).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { runTable } from '../src/core/tableview';
import { weaponInfo } from '../src/core/weapons/weaponInfo';
import { fakeState } from './fixtures';

const D = '2026-10-14';
let seq = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'w' + ++seq }).state;

/** Man 1 (armed) and man 2 (unarmed) on the two «Χαλαρά» seats of an armed service. */
function office() {
  const s0 = fakeState(45);
  const people = s0.people.map((p) => ({
    ...p,
    si: p.id === 2 ? 'Ι3 ΑΟΠΛΟ' : 'Ι1',
    weapon: String(7000 + p.id),
    post: null,
  }));
  const s = run({ ...s0, people } as AppState, {
    t: 'addBlock',
    phase: s0.settings.phase,
    name: 'Πύλη',
    kind: 'other',
    armed: true,
    n: 1,
    per: 2,
    hrs: '08:00-16:00',
    armLoose: true,
    from: D,
  });
  const keys = blocksOf(s.settings, s.settings.phase)
    .find((b) => b.name === 'Πύλη')
    ?.posts.map((p) => p.k) as string[];
  return { ...s, guards: { [D]: { [keys[0]]: 1, [keys[1]]: 2 } } };
}

describe('weapon numbers with a «Χαλαρά» armed seat', () => {
  it('the day view and the view of this hour work, and only the armed man holds his weapon', () => {
    const s = office();
    for (const now of [undefined, '10:00']) {
      const { arm } = weaponInfo(s, D, now);
      const men = arm.rows.map((r) => r.owner);
      expect(men).toContain(1);
      expect(men).not.toContain(2);
    }
  });

  it('a table of Αναλύσεις with a weapon column works', () => {
    const r = runTable(
      office(),
      { v: 1, row: { by: 'day' }, cols: ['wp.out', 'str.armed'], period: { k: 'today' } } as never,
      { today: D, now: 600 } as never,
    );
    expect(r).toMatchObject({ ok: true });
  });
});
