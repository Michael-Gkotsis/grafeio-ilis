// The floor plan actions, and a seeded random run that must never leave a piece outside or on another.
//
// Covering for: src/core/plan/edit.ts.
import { describe, expect, it } from 'vitest';
import * as edit from '../src/core/plan/edit';
import { inside, isWall, overlaps, rectOf } from '../src/core/plan/geometry';
import type { PieceDef, Plan, PlanItem } from '../src/core/plan/types';

interface Item extends PlanItem {
  who?: string;
}
const defs: PieceDef[] = [
  { k: 'bed', name: 'Κρεβάτι', w: 200, h: 90 },
  { k: 'box', name: 'Κολόνα', w: 40, h: 40 },
  { k: 'door', name: 'Πόρτα', w: 100, h: 10, wall: true },
  { k: 'win', name: 'Παράθυρο', w: 120, h: 10, wall: true },
];
let seq = 0;
const make: edit.MakeItem<Item> = (i) => ({ ...i, id: 'n' + ++seq, who: undefined });
const empty: Plan<Item> = { id: 'r', name: '', w: 860, h: 610, items: [] };
const bed = (id: string, x: number, y: number): Item => ({ id, k: 'bed', x, y, w: 200, h: 90, who: 'p:1' });
const room = (...items: Item[]): Plan<Item> => ({ ...empty, items });
const ok = <T extends object>(r: T | edit.PlanError): T => {
  if (edit.isPlanError(r)) throw new Error(r.error);
  return r;
};

describe('actions', () => {
  it('adds at the first free place; a door at the bottom wall', () => {
    const one = ok(edit.addItem(empty, defs, make, 'bed'));
    const two = ok(edit.addItem(one, defs, make, 'bed'));
    const three = ok(edit.addItem(two, defs, make, 'door'));
    expect(three.items.map((i) => [i.x, i.y, i.r])).toEqual([
      [0, 0, undefined],
      [200, 0, undefined],
      [0, 600, 180],
    ]);
    expect(empty.items).toEqual([]);
  });
  it('refuses with a reason', () => {
    const plan = room(bed('a', 0, 0), bed('b', 300, 0));
    expect(edit.addItem(plan, defs, make, 'bed', { x: 100, y: 0 })).toEqual({ error: 'Πέφτει πάνω σε άλλο.' });
    expect(edit.moveItem(plan, 'a', 200, 0, defs)).toEqual({ error: 'Πέφτει πάνω σε άλλο.' });
    expect(edit.turnItem(plan, 'x', defs)).toEqual({ error: 'Δεν υπάρχει πια.' });
    expect(edit.addItem({ ...empty, w: 150, h: 150 }, defs, make, 'bed')).toEqual({ error: 'Δεν χωράει.' });
  });
  it('moves in the room and keeps the same plan when nothing changes', () => {
    const plan = room(bed('a', 0, 0));
    expect(ok(edit.moveItem(plan, 'a', 900, -5, defs)).items[0]).toMatchObject({ x: 660, y: 0 });
    expect(edit.moveItem(plan, 'a', -10, 0, defs)).toBe(plan);
  });
  it('a copy goes next to the piece and the page resets its fields', () => {
    const next = ok(edit.copyItem(room(bed('a', 0, 0)), 'a', defs, make));
    expect(next.items[1]).toMatchObject({ x: 200, y: 0 });
    expect(next.items[1].who).toBeUndefined();
    expect(next.items[1].id).not.toBe('a');
  });
  it('a row stops at the wall and at the first piece in the way', () => {
    const plan = room(bed('a', 0, 0));
    const down = ok(edit.rowOf(plan, 'a', 20, 'down', 30, defs, make));
    expect(down.placed).toBe(4);
    expect(down.plan.items.map((i) => i.y)).toEqual([0, 120, 240, 360, 480]);
    const blocked = ok(edit.rowOf(room(bed('a', 0, 0), bed('b', 0, 300)), 'a', 5, 'down', 10, defs, make));
    expect(blocked.placed).toBe(2);
    expect(edit.rowOf(plan, 'a', 2, 'left', 0, defs, make)).toEqual({ error: 'Δεν χωράει.' });
  });
  it('turns: a free piece around itself, a door to the next wall', () => {
    expect(ok(edit.turnItem(room(bed('a', 200, 200)), 'a', defs)).items[0]).toMatchObject({ w: 90, h: 200, r: 90 });
    const door: Item = { id: 'd', k: 'door', x: 300, y: 600, w: 100, h: 10, r: 180 };
    const next = ok(edit.turnItem(room(door), 'd', defs)).items[0];
    expect(next).toMatchObject({ x: 0, y: 300, w: 10, h: 100, r: 270 });
    expect(ok(edit.slideItem(room(next), 'd', -10, defs)).items[0]).toMatchObject({ x: 0, y: 290 });
  });
  it('resizes along the piece, also when it is turned', () => {
    const plan = room({ id: 'a', k: 'bed', x: 0, y: 0, w: 90, h: 200, r: 90 });
    expect(ok(edit.resizeItem(plan, 'a', 190, 80, defs)).items[0]).toMatchObject({ w: 80, h: 190 });
    expect(edit.resizeItem(plan, 'a', 5, 80, defs)).toEqual({ error: 'Πολύ μικρό.' });
    expect(edit.resizeItem(plan, 'a', 700, 80, defs)).toEqual({ error: 'Δεν χωράει.' });
  });
  it('drops', () => {
    expect(ok(edit.dropItem(room(bed('a', 0, 0)), 'a')).items).toEqual([]);
  });
  it('a smaller room: wall pieces follow their wall, a piece outside refuses it', () => {
    const win: Item = { id: 'w', k: 'win', x: 850, y: 480, w: 10, h: 120, r: 90 };
    const next = ok(edit.resizeRoom(room(bed('a', 0, 0), win), 500, 400, defs));
    expect(next.items[1]).toMatchObject({ x: 490, y: 280, h: 120 });
    expect(edit.resizeRoom(room(bed('a', 600, 0)), 500, 610, defs)).toHaveProperty('error');
    expect(edit.resizeRoom(room(), 50, 400, defs)).toEqual({ error: 'Από 1,5 ως 30 μέτρα.' });
    expect(edit.resizeRoom(room(win), 860, 100, defs)).toHaveProperty('error');
  });
});

// A small seeded generator (mulberry32).
function random(seed: number) {
  let a = seed;
  return (n: number) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n) | 0;
  };
}

function step(plan: Plan<Item>, rnd: (n: number) => number): Plan<Item> {
  const id = plan.items.length ? plan.items[rnd(plan.items.length)].id : '';
  const k = defs[rnd(defs.length)].k;
  const at = () => ({ x: rnd(1000) - 50, y: rnd(700) - 50 });
  const dir = (['right', 'left', 'down', 'up'] as const)[rnd(4)];
  const row = () => {
    const r = edit.rowOf(plan, id, 1 + rnd(5), dir, rnd(50), defs, make);
    return edit.isPlanError(r) ? r : r.plan;
  };
  const actions = [
    () => edit.addItem(plan, defs, make, k),
    () => edit.addItem(plan, defs, make, k, at()),
    () => edit.moveItem(plan, id, at().x, at().y, defs),
    () => edit.slideItem(plan, id, rnd(200) - 100, defs),
    () => edit.turnItem(plan, id, defs),
    () => edit.copyItem(plan, id, defs, make),
    row,
    () => edit.resizeItem(plan, id, 10 + rnd(300), 10 + rnd(150), defs),
    () => edit.dropItem(plan, id),
    () => edit.resizeRoom(plan, 100 + rnd(900), 100 + rnd(700), defs),
  ];
  const r = actions[rnd(actions.length)]();
  return edit.isPlanError(r) ? plan : r;
}

function broken(plan: Plan<Item>): string[] {
  return plan.items.flatMap((i, n) => [
    ...(inside(plan, i) ? [] : [`${i.id} outside`]),
    ...plan.items
      .slice(n + 1)
      .filter((o) => isWall(defs, o.k) === isWall(defs, i.k) && overlaps(rectOf(i), rectOf(o)))
      .map((o) => `${i.id} on ${o.id}`),
    ...(new Set(plan.items.map((o) => o.id)).size === plan.items.length ? [] : ['repeated id']),
  ]);
}

describe('random run', () => {
  it('after every one of 200 actions nothing is outside or overlaps', () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const rnd = random(seed);
      let plan = empty;
      for (let n = 0; n < 200; n++) {
        plan = step(plan, rnd);
        expect(broken(plan), `seed ${seed}, action ${n}`).toEqual([]);
      }
    }
  });
});
