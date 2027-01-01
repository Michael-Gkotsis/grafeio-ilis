// Κατόψεις: the numbers of each θάλαμος, who has no bed or φοριαμό, the places of one person, and a random run.
import { describe, expect, it } from 'vitest';
import type { Command } from '../src/shared/commands';
import type { AppState } from '../src/core/model/state';
import type { WhoRef } from '../src/core/model/roomPlan';
import { coverageOf, noBedList, noLockerList, placesOf } from '../src/core/rooms/coverage';
import { readRoomPlans } from '../src/core/rooms/readPlans';
import { roomIndex } from '../src/core/rooms/roomIndex';
import { spreadBeds, spreadLockers } from '../src/core/rooms/spread';
import { cadre, dbOf, placeData, roomPlan, run, step, world } from './support/room-world';

const at = (plan: string, item: string, slot = 0) => ({ plan, item, slot });
const base = () => {
  let s = world([3, 3, null, 7], {
    roomPlans: [roomPlan('st', null, 1, 1), roomPlan('r3', 3, 2, 3)],
    cadreList: [cadre('k', { livesIn: true }), cadre('m')],
  });
  s = step(s, { t: 'giveBed', who: 'p:1', ...at('r3', 'b1') });
  s = step(s, { t: 'setPlace', ...at('r3', 'b2'), st: 'off' });
  s = step(s, { t: 'setPlace', ...at('r3', 'b2', 1), st: 'hold', txt: 'ΝΕΟ' });
  s = step(s, { t: 'giveLocker', who: 'p:1', on: true, ...at('r3', 'l1') });
  s = step(s, { t: 'giveLocker', who: 'c:m', on: true, ...at('r3', 'l1') });
  return step(s, { t: 'giveLocker', who: 'p:1', on: true, ...at('st', 'l1') });
};

describe('coverageOf', () => {
  it('has a row per θάλαμος, a row for people with no κάτοψη and totals', () => {
    const c = coverageOf(base());
    expect(c.rows.map((r) => [r.plan, r.name])).toEqual([
      ['r3', 'Θάλαμος 3'],
      [null, 'Θάλαμος 7'],
      ['st', 'Στελεχών'],
    ]);
    expect(c.rows[0]).toMatchObject({ beds: 4, taken: 1, free: 1, off: 1, hold: 1, noBed: 1 });
    expect(c.rows[0]).toMatchObject({ lockers: 3, lockersTaken: 1, shared: 1, noLocker: 1 });
    expect(c.rows[1]).toMatchObject({ beds: 0, noBed: 0, noLocker: 0 });
    expect(c.total.s).toMatchObject({ beds: 4, noBed: 2, noLocker: 2 });
    expect(c.total.c).toMatchObject({ beds: 2, free: 2, noBed: 1, noLocker: 1 });
    expect(c.total.all).toMatchObject({ beds: 6, noBed: 3 });
  });
  it('lists who has none: only the cadre who live in', () => {
    expect(noBedList(base())).toEqual(['p:2', 'p:3', 'c:k']); // p:4 is in a θάλαμος that nobody drew;
    expect(noLockerList(base())).toEqual(['p:2', 'p:3', 'c:k']);
  });
  it('gives the places of one person and marks a φοριαμό in another θάλαμος', () => {
    const p = placesOf(base(), 'p:1');
    expect(p.bed).toMatchObject({ plan: 'r3', code: '1Α', name: 'Θάλαμος 3' });
    expect(p.lockers.map((l) => [l.code, l.name, !!l.other])).toEqual([
      ['Φ1', 'Στελεχών', true],
      ['Φ1', 'Θάλαμος 3', false],
    ]);
    expect(placesOf(base(), 'p:2')).toEqual({ bed: null, lockers: [] });
  });
  it('keeps one index while the plans and the people are the same', () => {
    const s = base();
    expect(roomIndex({ ...s })).toBe(roomIndex(s));
    expect(roomIndex({ ...s, people: [...s.people] })).not.toBe(roomIndex(s));
  });
});

/** A seeded generator (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return (n: number): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

function randomCommand(s: AppState, r: (n: number) => number): Command {
  const pick = <T>(l: T[]): T => l[r(l.length)];
  const who = (): WhoRef => (r(4) ? `p:${pick(s.people).id}` : `c:${pick(s.cadreList).id}`);
  const plan = pick(s.roomPlans!);
  const it = pick(plan.items);
  const place = at(plan.id, it.id, r(it.slots!.length));
  const kind = r(11);
  if (kind < 3) return { t: 'giveBed', who: who(), ...place, mode: pick([undefined, 'swap', 'out']) };
  if (kind === 3) return { t: 'leaveBed', who: who() };
  if (kind === 4) return { t: 'giveLocker', who: who(), on: !!r(4), ...place };
  if (kind === 5) return { t: 'leaveLockers', who: who() };
  if (kind === 6) return { t: 'setPlace', st: pick(['off', 'hold', null, null]), txt: 'ΝΕΟ', ...place };
  if (kind === 7)
    return {
      t: 'spreadPlaces',
      beds: spreadBeds(s, { move: !!r(2) }).give,
      lockers: spreadLockers(s, { share: !!r(2) }).give,
    };
  if (kind === 8) return { t: 'setLivesIn', cids: [pick(s.cadreList).id], on: !!r(2) };
  // a change of θάλαμος outside these commands leaves an old ref behind
  return { t: 'moveRoom', pids: [pick(s.people).id], room: pick([null, 2, 3]) };
}

/** One bed per person, one person per bed, and the sums of the coverage. */
function check(s: AppState): void {
  const slots = roomIndex(s).slots;
  const onBeds = slots.filter((x) => x.bed).flatMap((x) => x.live);
  expect(new Set(onBeds).size).toBe(onBeds.length);
  expect(slots.filter((x) => x.bed && x.live.length > 1)).toEqual([]);
  const c = coverageOf(s);
  for (const n of [...c.rows, c.total.s, c.total.c, c.total.all])
    expect(n.taken + n.free + n.off + n.hold).toBe(n.beds);
  expect(c.total.all.beds).toBe(c.rows.reduce((a, x) => a + x.beds, 0));
  expect(c.total.all.taken).toBe(onBeds.length);
  expect(c.total.all.noBed).toBe(noBedList(s).length);
  expect(readRoomPlans(s.roomPlans)).toEqual(s.roomPlans);
}

describe('500 random commands', () => {
  it('keep the rules, and undo of all gives the first state', { timeout: 60000 }, async () => {
    const start = world([2, 2, 2, 3, 3, 3, null, 5], {
      roomPlans: [roomPlan('r2', 2, 2, 2), roomPlan('r3', 3, 1, 3), roomPlan('st', null, 2, 1)],
      cadreList: [cadre('k', { livesIn: true }), cadre('m'), cadre('n', { livesIn: true })],
    });
    const store = await dbOf(start);
    const first = JSON.parse(JSON.stringify(placeData(store.state)));
    const r = rng(7);
    const patches = [];
    for (let i = 0; i < 500; i++) {
      const c = randomCommand(store.state, r);
      let next: AppState;
      try {
        next = run(store.state, c).state;
      } catch (e) {
        expect((e as Error).message).toMatch(/[Α-ω]/);
        continue;
      }
      if (next === store.state) continue;
      patches.push(store.commit(next));
      check(store.state);
    }
    expect(patches.length).toBeGreaterThan(200);
    while (patches.length) store.revert(patches.pop()!);
    expect(JSON.parse(JSON.stringify(placeData(store.state)))).toEqual(first);
    store.close();
  });
});
