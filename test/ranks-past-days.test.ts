// A paper of a day before a planned rank started writes the old rank, also after the rank was applied.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { ranksApplied, withRanksOn } from '../src/core/people/rankNext';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: Command, today = '2026-12-20') => apply(s, c, { today, newId: () => 'r' + ++n }).state;

function office(): AppState {
  const s = run(fakeState(6), {
    t: 'saveCadre',
    cadre: { rank: 'ΛΧΙΑΣ', origin: 'ΕΠΟΠ', hk: 'Λοχίες', last: 'ΔΟΚΙΜΟΣ', first: 'ΑΛΦΑ' },
  });
  return run(s, {
    t: 'setNewRanks',
    from: '2027-01-01',
    rows: [{ who: 'c', id: s.cadreList[0].id, rank: 'ΕΠΛΧΙΑΣ Β΄' }],
  });
}
const applied = () => run(office(), { t: 'applyRanks' }, '2027-01-03');

describe('the past of an applied rank', () => {
  it('gives the old rank and ΗΚΑΙ row before the day, the new one from it', () => {
    const s = applied();
    const now = s.cadreList[0];
    expect(now.rank).toBe('ΕΠΛΧΙΑΣ Β΄');
    const before = withRanksOn(s, '2026-12-31').cadreList[0];
    expect([before.rank, before.hk]).toEqual(['ΛΧΙΑΣ', 'Λοχίες']);
    expect(withRanksOn(s, '2027-01-01')).toBe(s);
  });
  it('is the same state object when nothing is planned or applied', () => {
    const s = fakeState(6);
    expect(withRanksOn(s, '2020-01-01')).toBe(s);
  });
  it('never takes the stored rank back', () => {
    const s = applied();
    expect(ranksApplied(s, '2026-12-01')).toBe(s);
  });
  it('is kept by the card and dropped when the card goes back to the old rank', () => {
    const s = applied();
    const c = s.cadreList[0];
    const save = (rank: string) =>
      run(s, { t: 'saveCadre', cadre: { ...c, rank, phone: '6900000000' } }, '2027-01-05').cadreList[0];
    expect(save(c.rank).rankWas?.rank).toBe('ΛΧΙΑΣ');
    expect(save('ΛΧΙΑΣ').rankWas).toBeUndefined();
  });
});
