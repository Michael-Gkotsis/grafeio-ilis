// «Νέα ΕΣΣΟ…»: the στελέχη stay, so their permanent posts, «Ποιος κάνει τι», hand counts and hour corrections stay.
import { describe, expect, it } from 'vitest';
import { freshState } from '../src/core/esso/esso';
import type { AppState } from '../src/core/model/state';
import { fakeState } from './fixtures';

const TODAY = '2027-02-01';

function old(): AppState {
  const s = fakeState(6);
  s.cadreList = [
    { id: 'c1', pid: -1, rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΛΦΑ', first: 'ΔΟΚΙΜΗ', active: true },
  ] as AppState['cadreList'];
  s.settings = {
    ...s.settings,
    fixed: { ly: 3, dy: -1, a: 5, b: -9 },
    guests: [{ s: 'Δ', y: 2026, from: '2026-12-01', stay: [3, 5], own: [4, 5] }],
  } as AppState['settings'];
  s.caps = { 3: { ly: 'x' }, 5: { ly: 'y' }, [-1]: { ly: 'z' } };
  s.baseline = { 5: { th: 1 }, [-1]: { th: 2 } };
  s.dutyHand = { '2027-01': { 5: { on: TODAY, n: { th: 1 } }, [-1]: { on: TODAY, n: { th: 2 } } } };
  s.guards = { '2027-01-20': { p1: -1, p2: 3, p3: 5 } };
  const fix = (id: string, post: string) => ({ id, day: '2027-01-20', post, n: 0, out: 'x', why: 'δοκιμή' });
  s.dutyFix = [fix('a', 'p1'), fix('b', 'p2'), fix('c', 'p3')];
  return s;
}
const fresh = (stay?: Set<number>) => freshState(old(), { s: 'Α', y: 2027, from: TODAY }, TODAY, '/x', undefined, stay);

describe('freshState keeps the data of those who stay', () => {
  it('with men who stay', () => {
    const f = fresh(new Set([3, 4]));
    expect(f.settings.fixed).toEqual({ ly: 3, dy: -1 });
    expect(f.caps).toEqual({ 3: { ly: 'x' }, [-1]: { ly: 'z' } });
    expect(f.baseline).toEqual({ [-1]: { th: 2 } });
    expect(Object.keys(f.dutyHand['2027-01'])).toEqual(['-1']);
    expect(f.dutyFix.map((x) => x.id)).toEqual(['a', 'b']);
    // the numbers of the men who go are given again, so no list may keep them
    expect(f.settings.guests?.[0]).toMatchObject({ stay: [3], own: [4] });
  });

  it('with nobody who stays: the στελέχη keep theirs', () => {
    const f = fresh();
    expect(f.settings.fixed).toEqual({ dy: -1 });
    expect(f.caps).toEqual({ [-1]: { ly: 'z' } });
    expect(f.baseline).toEqual({ [-1]: { th: 2 } });
    expect(f.dutyFix.map((x) => x.id)).toEqual(['a']);
  });
});
