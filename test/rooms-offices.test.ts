// The θάλαμοι of a total: every office of the joined state counts as it counts at home.
import { describe, expect, it } from 'vitest';
import type { AppState } from '../src/core/model/state';
import { coverageOf, noBedList, noLockerList } from '../src/core/rooms/coverage';
import { roomStates } from '../src/core/rooms/offices';
import { tonightCount, tonightOf } from '../src/core/rooms/tonight';
import { mergeStates } from '../src/core/org';
import { DAY, SELF, joinedRooms, offices } from './support/room-offices';

/** A ref of the joined state as the office itself writes it. */
const home = (ref: string) =>
  ref.startsWith('p:') ? `p:${Number(ref.slice(2)) % 1_000_000}` : `c:${ref.split(':').pop()}`;
const numbers = (s: AppState) => ({
  cover: coverageOf(s),
  night: tonightCount(s, DAY),
  noBed: noBedList(s).map(home),
  noLocker: noLockerList(s).map(home),
});

describe('roomStates', () => {
  it('gives for each office the numbers of its own state', () => {
    const { all, joined } = joinedRooms();
    const got = roomStates(joined);
    expect(got.map((o) => o.name)).toEqual(all.map((o) => o.office.name));
    expect(got.map((o) => numbers(o.state))).toEqual(all.map((o) => numbers(o.state)));
  });

  it('keeps the duty of a στέλεχος that takes him out of the camp', () => {
    const { joined } = joinedRooms();
    for (const o of roomStates(joined)) {
      const cid = o.state.cadreList.find((c) => c.id.endsWith('z'))!.id;
      expect(tonightOf(o.state, DAY)(`c:${cid}`)).toEqual({ in: false, why: 'away', txt: 'ΕΞΩ' });
    }
  });

  it('is the state itself for one office and gives the same array for the same joined state', () => {
    const [own] = offices();
    expect(roomStates(own.state)).toEqual([{ id: '', name: '', state: own.state }]);
    const { joined } = joinedRooms();
    expect(roomStates(joined)).toBe(roomStates(joined));
  });

  it('adds no key to a joined office with no κάτοψη', () => {
    const [own, a] = offices();
    const bare = { ...a, state: { ...a.state, roomPlans: undefined } };
    const joined = mergeStates([own, bare], own.state.settings, { self: SELF });
    expect('roomPlans' in joined.joined!.parts[1].home).toBe(false);
    expect(coverageOf(roomStates(joined)[1].state).total.all.beds).toBe(0);
  });
});
