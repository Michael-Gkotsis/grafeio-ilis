// The tables of the θάλαμοι on «Αναλύσεις» with 300 soldiers in 20 θάλαμοι: each stays inside the limit of a
// table of people (a development PC is about 6-10 times faster than the Atom target).
import { beforeAll, describe, expect, it } from 'vitest';
import { runTable, START_COLS, type TableDef, type ThingKey } from '../src/core/tableview';
import { benchState } from '../bench/state';
import type { AppState } from '../src/shared/domain';
import { roomPlan } from './support/room-world';

const END = '2026-12-15';
let s: AppState;
beforeAll(() => {
  const base = benchState({ n: 300, days: 60, fut: 0, end: END });
  // 20 θάλαμοι of 8 bunks and 8 doors; 15 soldiers each, every one with a bed and a door
  const plans = Array.from({ length: 20 }, (_, r) => {
    const plan = roomPlan('r' + r, r + 1, 8, 8);
    const men = base.people.slice(r * 15, r * 15 + 15);
    const beds = plan.items.filter((i) => i.k === 'bed2').flatMap((i) => i.slots!);
    const doors = plan.items.filter((i) => i.k === 'lock1').flatMap((i) => i.slots!);
    men.forEach((p, i) => {
      beds[i].who = [`p:${p.id}`];
      doors[i % doors.length].who = [...(doors[i % doors.length].who ?? []), `p:${p.id}`];
    });
    return plan;
  });
  s = {
    ...base,
    settings: { ...base.settings, rooms: { ...base.settings.rooms, n: 20 } as never },
    people: base.people.map((p, i) => ({ ...p, room: Math.floor(i / 15) + 1 })),
    roomPlans: plans,
  };
}, 120_000);

const time = (def: TableDef): number => {
  const a = performance.now();
  const r = runTable({ ...s }, def, { today: END, now: 600 });
  const ms = performance.now() - a;
  if (!r.ok) throw new Error(r.error);
  return ms;
};

describe('speed of the tables of the θάλαμοι', () => {
  it.each(['room', 'bed', 'locker'] as ThingKey[])('every column of «%s»', (of) => {
    const def: TableDef = { v: 1, row: { by: 'thing', of }, cols: START_COLS[of], period: { k: 'month' } };
    expect(time(def)).toBeLessThan(2000);
  });
  it('the counts of the places in a table of groups and in a table of people', () => {
    const cols = ['plan.bed', 'plan.nobed', 'plan.nolocker', 'plan.shared'];
    expect(time({ v: 1, row: { by: 'group', key: 'room' }, cols, period: { k: 'today' } })).toBeLessThan(2000);
    const people: TableDef = { v: 1, row: { by: 'person' }, cols: ['f.bed', 'f.locker'], period: { k: 'today' } };
    expect(time(people)).toBeLessThan(2000);
  });
});
