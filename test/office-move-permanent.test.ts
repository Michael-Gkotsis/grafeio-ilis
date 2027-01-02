// A man who was seconded here and later comes for good is no longer «Αποσπασμένος».
// Why: the mark stayed on his card, so the check for one ΑΣΜ in two offices passed over him.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: unknown, today = '2026-12-16'): AppState =>
  apply(s, c as Command, { today, newId: () => 'm' + ++n }).state;
const CARD = { rank: 'ΣΤΡ', last: 'ΠΑΠΑΣ', first: 'ΓΕΩΡΓΙΟΣ', father: 'Ν', asm: 'ΑΣ-7788' };
const arrive = (on: string, seconded?: { from: string; to?: string }) => ({
  t: 'arriveFrom',
  person: CARD,
  on,
  fromName: '1ος Λόχος',
  ...(seconded && { seconded }),
});
const man = (s: AppState) => s.people.find((p) => p.asm === CARD.asm)!;

describe('permanent transfer after a secondment', () => {
  it('a man who went back comes in with no mark and no note', () => {
    let s = run(fakeState(4), arrive('2026-12-16', { from: '2026-12-16', to: '2026-12-18' }));
    s = run(s, { t: 'applyMoves' }, '2026-12-19');
    expect(man(s).active).toBe(false);
    s = run(s, arrive('2027-01-10'), '2027-01-10');
    expect(man(s).active).toBe(true);
    expect(man(s).attached).toBeFalsy();
    expect(man(s).notes).toBe('');
  });

  it('a man still here on the secondment stops being seconded and does not leave at its end', () => {
    let s = run(fakeState(4), arrive('2026-12-16', { from: '2026-12-16', to: '2026-12-30' }));
    s = run(s, arrive('2026-12-20'), '2026-12-20');
    expect(man(s).attached).toBeFalsy();
    expect(man(s).notes).toBe('');
    expect(man(s).inOn).toBe('2026-12-16');
    expect(man(s).moves?.filter((m) => !m.done) ?? []).toEqual([]);
  });
});
