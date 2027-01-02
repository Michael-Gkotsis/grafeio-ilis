// Linked Δυναμολόγιο: taking a man off never deletes the row of another man with the same surname and name.
// Made-up people only.
import { describe, expect, it } from 'vitest';
import { planPeopleWrite } from '../src/core/excel-in/personnelBack';
import { snapFromSheet } from '../src/shared/sources';
import { linkedRoster } from './support/linked-roster';

// man 5 has the surname and name of man 2, another ΑΣΜ and father, and no row
function namesakes() {
  const t = linkedRoster();
  const man = t.state().people[1];
  t.add({ ...man, id: 5, asm: '900005', father: 'ΕΥΑΓΓΕΛΟΣ' });
  return t;
}
const plan = (t: ReturnType<typeof namesakes>, keys: string[], outSheet: boolean) => {
  const s = t.state();
  const snap = snapFromSheet(t.main, t.bind, s.people.slice(0, 4));
  snap[5] = { ...snap[2], asm: '900005', father: 'ΕΥΑΓΓΕΛΟΣ' };
  return planPeopleWrite(t.main, t.bind, s, snap, keys, { outSheet });
};
const untouched = (p: ReturnType<typeof planPeopleWrite>) => [p.deletes, p.sets.filter((x) => x.r === 4), p.left];

describe('the row of a namesake', () => {
  it('stays when the other man goes out of the strength', () => {
    const t = namesakes();
    t.leave(5, 'ΑΠΟΛΥΣΗ', '2026-12-01');
    expect(untouched(plan(t, [], true))).toEqual([[], [], []]);
  });

  it('stays when the other man is deleted from the app', () => {
    const t = namesakes();
    const s = t.state();
    const p = planPeopleWrite(
      t.main,
      t.bind,
      { ...s, people: s.people.filter((x) => x.id !== 5) },
      { 5: { ...snapFromSheet(t.main, t.bind, s.people.slice(0, 4))[2], asm: '900005', father: 'ΕΥΑΓΓΕΛΟΣ' } },
      ['5'],
      { outSheet: true },
    );
    expect(untouched(p)).toEqual([[], [], []]);
  });

  it('a row with no ΑΣΜ and no other owner still goes', () => {
    const t = linkedRoster();
    t.main.rows[4][6] = null;
    t.leave(2, 'ΑΠΟΛΥΣΗ', '2026-12-01');
    expect(t.write().deletes).toHaveLength(1);
  });
});
