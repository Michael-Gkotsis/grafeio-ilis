// Κατόψεις: the proposals of «Μοίρασε» for beds and φοριαμοί.
import { describe, expect, it } from 'vitest';
import { spreadBeds, spreadLockers } from '../src/core/rooms/spread';
import type { WhoRef } from '../src/core/model/roomPlan';
import { cadre, roomPlan, step, whoOn, world } from './support/room-world';

const plans = () => [roomPlan('r5', 5, 2, 2), roomPlan('r3', 3, 1, 1), roomPlan('st', null, 1, 1)];
const short = (l: { who: WhoRef; plan: string; item: string; slot: number }[]) =>
  l.map((g) => `${g.who}>${g.plan}.${g.item}.${g.slot}`);

describe('spreadBeds', () => {
  const s = () =>
    world([3, 3, 3, null, 5, 7], {
      roomPlans: plans(),
      cadreList: [cadre('k', { livesIn: true }), cadre('m')],
    });

  it('own θάλαμος first (lower level first), then those with none; the rest are named with the reason', () => {
    const r = spreadBeds(s());
    expect(short(r.give)).toEqual(['p:1>r3.b1.1', 'p:2>r3.b1.0', 'p:5>r5.b1.1', 'p:4>r5.b1.0', 'c:k>st.b1.1']);
    expect(r.left).toEqual([
      { who: 'p:6', why: 'Ο Θάλαμος 7 δεν έχει κάτοψη' },
      { who: 'p:3', why: 'Ο Θάλαμος 3 δεν έχει ελεύθερο κρεβάτι' },
    ]);
  });
  it('with «move» a full θάλαμος sends to the one with the most free beds, and the command takes the list', () => {
    const r = spreadBeds(s(), { move: true });
    expect(short(r.give)).toContain('p:3>r5.b2.1');
    const next = step(s(), { t: 'spreadPlaces', beds: r.give, lockers: [] });
    expect(next.people[2].room).toBe(5);
    expect(whoOn(next, 'r5', 'b2', 1)).toEqual(['p:3']);
    expect(spreadBeds(next).give).toEqual([]);
  });
  it('only the chosen θάλαμοι', () => {
    const r = spreadBeds(s(), { plans: ['r5'] });
    expect(short(r.give)).toEqual(['p:5>r5.b1.1', 'p:4>r5.b1.0']);
    expect(r.left).toEqual([]);
  });
  it('skips broken and kept beds', () => {
    let t = step(s(), { t: 'setPlace', plan: 'r3', item: 'b1', slot: 1, st: 'off' });
    t = step(t, { t: 'setPlace', plan: 'r3', item: 'b1', slot: 0, st: 'hold', txt: 'ΝΕΟ' });
    expect(spreadBeds(t, { plans: ['r3'] }).give).toEqual([]);
  });
});

describe('spreadLockers', () => {
  const s = () => {
    const t = world([3, 3, 5, 5, 5], { roomPlans: plans(), cadreList: [cadre('k', { livesIn: true })] });
    return step(t, { t: 'spreadPlaces', beds: spreadBeds(t).give, lockers: [] });
  };
  it('one own door each; without «share» the rest are left', () => {
    const r = spreadLockers(s());
    expect(short(r.give)).toEqual(['p:1>r3.l1.0', 'p:3>r5.l1.0', 'p:4>r5.l2.0', 'c:k>st.l1.0']);
    expect(r.left.map((x) => x.who)).toEqual(['p:2', 'p:5']);
    expect(r.left[0].why).toBe('Θάλαμος 3: δεν έχει ελεύθερο φοριαμό');
  });
  it('with «share» two on a door, then three; applied in one command', () => {
    const r = spreadLockers(s(), { share: true });
    expect(r.left).toEqual([]);
    const next = step(s(), { t: 'spreadPlaces', beds: [], lockers: r.give });
    expect(whoOn(next, 'r3', 'l1')).toEqual(['p:1', 'p:2']);
    expect(whoOn(next, 'r5', 'l1')).toEqual(['p:3', 'p:5']);
    expect(spreadLockers(next, { share: true }).give).toEqual([]);
  });
  it('never more than three on a door', () => {
    const t = world([3, 3, 3, 3], { roomPlans: [roomPlan('r3', 3, 2, 1)] });
    const u = step(t, { t: 'spreadPlaces', beds: spreadBeds(t).give, lockers: [] });
    const r = spreadLockers(u, { share: true });
    expect(r.give.map((g) => g.with ?? 0)).toEqual([0, 1, 2]);
    expect(r.left.map((x) => x.who)).toEqual(['p:4']);
  });
});
