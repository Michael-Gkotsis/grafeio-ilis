// biome-ignore-all format: dense test code
// P-034 (Michael 8/12): with no duty history the first fill goes round the rooms in list order. Fake names only.
import { describe, expect, it } from 'vitest';
import { fairCompare, fairMap, fillDay, seedRank } from '../src/shared/rules';
import { fakeState } from './fixtures';
import type { AppState } from '../src/shared/domain';

const D1 = '2026-12-01', D2 = '2026-12-02';
// 4 rooms x 6 men, ids 1..24 in list order, room r holds ids r, r+4, ...
const rooms = (): AppState => { const s = fakeState(24); s.people.forEach((p, i) => { p.room = (i % 4) + 1; p.si = 'Ι1'; p.post = null; }); return s; };
const order = (s: AppState, d: string) => {
  const f = fairMap(s, s.people, d), cmp = fairCompare(false, 'th', d);
  return [...f.values()].sort(cmp).map((x) => x.pid);
};
const fill = (s: AppState, d: string): AppState => ({ ...s, guards: { ...s.guards, [d]: fillDay(s, d).guards[d] } });
const roomOf = (s: AppState, id: number) => s.people.find((p) => p.id === id)!.room;

describe('P-034: first fill with no history', () => {
  it('the order is a round over the rooms: first of each room, then the second of each room', () => {
    const s = rooms();
    expect(order(s, D1).slice(0, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(order(s, D1).slice(8, 12).map((id) => roomOf(s, id))).toEqual([1, 2, 3, 4]);
  });
  it('a man with no room comes after the rooms, by list order', () => {
    const s = rooms(); s.people[0].room = null; s.people[1].room = null;
    expect(order(s, D1).slice(-2)).toEqual([1, 2]);
  });
  it('the real fill gives the seats to the top of each room, not the end of the list', () => {
    const s = fill(rooms(), D1), ids = Object.values(s.guards[D1]).filter((id) => id > 0);
    expect(ids.length).toBeGreaterThan(0);
    expect(Math.max(...ids.map((id) => id - 1))).toBeLessThan(ids.length + 4);
    expect(new Set(ids.map((id) => roomOf(s, id))).size).toBeGreaterThan(1);
  });
  it('the next day continues the round: the ones who served are behind the ones who did not', () => {
    const s = fill(rooms(), D1), served = new Set(Object.values(s.guards[D1])), o = order(s, D2);
    expect(o.slice(0, 3).every((id) => !served.has(id))).toBe(true);
  });
  it('men with history keep seedRank (equal numbers)', () => {
    const s = rooms(); s.baseline = { 1: { th: 1 }, 2: { th: 1 }, 3: { th: 1 } }; // equal history
    const hist = order(s, D1).filter((id) => id <= 3);
    expect(hist).toEqual([1, 2, 3].sort((a, b) => seedRank(D1, a) - seedRank(D1, b)));
  });
});
