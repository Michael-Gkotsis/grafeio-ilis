// A weapon move by hand for one member of the cadre.
//
// Purpose: the history text of «Έξοδος», «Είσοδος» and «Διόρθωση» of weapons names a στέλεχος with a seat, alone or with
//   soldiers. It looked only in the soldiers, so with one στέλεχος ticked the command stopped and nothing was written.
// Does NOT: test the counts of the weapons out (test/weapons-left-out.test.ts).
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const D = '2026-10-14';
let seq = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'cw' + ++seq });

/** Cadre member «sm1» holds weapon 7002 and is man −1 on the seats and in the weapon moves. */
function office(): AppState {
  const s = fakeState(5);
  const people = s.people.map((p) => (p.id === 1 ? { ...p, weapon: '5001' } : p));
  const cadreList = [
    {
      id: 'sm1',
      pid: -1,
      rank: 'ΛΟΧΙΑΣ',
      last: 'ΔΟΚΙΜΑΣΤΙΚΟΣ',
      first: 'ΑΛΦΑΣ',
      active: true,
      weapon: '7002',
      hk: 'Λοχίες',
    },
  ] as unknown as AppState['cadreList'];
  return { ...s, people, cadreList };
}

describe('weapon moves of the cadre', () => {
  it('out, corrected and back in, for one στέλεχος alone', () => {
    const out = run(office(), { t: 'weaponOut', pids: [-1], reason: 'ΒΟΛΗ', day: D, time: '10:00' } as Command);
    expect(out.text).toContain('ΔΟΚΙΜΑΣΤΙΚΟΣ');
    expect(out.state.weaponLog).toMatchObject([{ pid: -1, weapon: '7002' }]);
    const ids = (out.state.weaponLog || []).map((m) => m.id);
    const fix = run(out.state, { t: 'editWeaponMoves', ids, patch: { outTime: '11:00' } } as never);
    expect(fix.text).toContain('ΔΟΚΙΜΑΣΤΙΚΟΣ');
    const back = run(fix.state, { t: 'weaponIn', ids, day: D, time: '12:00' } as never);
    expect(back.text).toContain('ΔΟΚΙΜΑΣΤΙΚΟΣ');
  });

  it('a soldier and a στέλεχος together: both names', () => {
    const r = run(office(), { t: 'weaponOut', pids: [1, -1], reason: 'ΒΟΛΗ', day: D, time: '10:00' } as Command);
    expect(r.text).toContain('2 άτομα (');
    expect(r.text).toContain('ΔΟΚΙΜΑΣΤΙΚΟΣ');
  });
});
