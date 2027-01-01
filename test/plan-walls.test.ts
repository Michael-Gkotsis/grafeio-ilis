// Inner walls: doors on them, what goes with them, their ends, and a seeded random run with areas too.
//
// Covering for: src/core/plan/ (inner walls).
import { describe, expect, it } from 'vitest';
import * as edit from '../src/core/plan/edit';
import { firstFree, freeAt, gaps, isOuter, onWall } from '../src/core/plan/geometry';
import { stretched } from '../src/core/plan/groups';
import type { Plan, PlanItem } from '../src/core/plan/types';
import { broken, defs, door, make, ok, room, spot, wall } from './support/plan-walls';

const bed: PlanItem = { id: 'b', k: 'bed', x: 100, y: 100, w: 200, h: 90 };

describe('where walls may be', () => {
  it('crosses walls, touches the outer wall, never lies over a piece', () => {
    const plan = room(wall('a', 0, 300), bed);
    const across: PlanItem = { id: 'c', k: 'part', x: 150, y: 210, w: 10, h: 200, r: 90 };
    expect(ok(edit.addItem(plan, defs, make, 'part', across)).items).toHaveLength(3);
    expect(edit.moveItem(plan, 'a', 0, 150, defs)).toEqual({ error: 'Πέφτει πάνω σε άλλο.' });
    expect(edit.moveItem(plan, 'b', 100, 250, defs)).toEqual({ error: 'Πέφτει πάνω σε άλλο.' });
  });
  it('a new wall stays clear of the outer walls, a new bed does not lie on a wall', () => {
    expect(ok(edit.addItem(room(), defs, make, 'part')).items[0]).toMatchObject({ x: 60, y: 60, w: 200, h: 10 });
    expect(firstFree(room(wall('a', 0, 40, 860)), 200, 90, defs, 'bed')).toEqual({ x: 0, y: 50 });
  });
  it('distances end at an inner wall', () => {
    expect(gaps(room(wall('a', 0, 300), bed), bed, defs)).toEqual({ left: 100, right: 560, top: 100, bottom: 110 });
  });
  it('turns 90 degrees and only its length changes', () => {
    const plan = room(wall('a', 200, 300, 200));
    expect(spot(ok(edit.turnItem(plan, 'a', defs)), 'a')).toEqual([295, 205, 10, 200, 90]);
    expect(spot(ok(edit.resizeItem(plan, 'a', 250, 80, defs)), 'a')).toEqual([200, 300, 250, 10, 0]);
  });
  it('the keyboard never slides a wall away from its doors', () => {
    const plan = room(wall('a', 200, 300), door('d', 250, 300));
    expect(edit.slideItem(plan, 'a', 100, defs)).toBe(plan);
  });
  it('each end stretches alone, inside the room', () => {
    const a = wall('a', 200, 300, 200);
    expect(stretched(room(a), a, 'end', 2000)).toMatchObject({ x: 200, w: 660 });
    expect(stretched(room(a), a, 'start', 150)).toMatchObject({ x: 150, w: 250 });
    expect(stretched(room(a), a, 'start', 900)).toMatchObject({ x: 390, w: 10 });
    expect(ok(edit.stretchItem(room(a), 'a', 'end', 400, defs)).items[0]).toBe(a);
  });
});

describe('doors on an inner wall', () => {
  const plan = room(wall('a', 200, 300), door('d', 250, 300));
  it('a door goes to the nearest wall, outer or inner, and opens to the side of the pointer', () => {
    const free = door('n', 0, 0);
    expect(onWall(room(wall('a', 200, 300)), free, 250, 280, defs)).toMatchObject({ x: 250, y: 300, r: 180 });
    expect(onWall(room(wall('a', 200, 300)), free, 250, 310, defs).r).toBeUndefined();
    expect(onWall(room(wall('a', 200, 300)), free, 250, 20, defs)).toMatchObject({ x: 250, y: 0 });
    const upright: PlanItem = { id: 'v', k: 'part', x: 400, y: 100, w: 10, h: 300, r: 90 };
    expect(onWall(room(upright), free, 340, 200, defs)).toMatchObject({ x: 400, y: 160, w: 10, h: 100, r: 90 });
  });
  it('a wall shorter than the door does not take it', () => {
    expect(onWall(room(wall('a', 200, 300, 80)), door('n', 0, 0), 190, 300, defs)).not.toMatchObject({ y: 300 });
  });
  it('the door moves, turns and goes with its wall', () => {
    expect(spot(ok(edit.moveItem(plan, 'a', 300, 200, defs)), 'd')).toEqual([350, 200, 100, 10, 0]);
    const turned = ok(edit.turnItem(plan, 'a', defs));
    expect(spot(turned, 'a')).toEqual([345, 155, 10, 300, 90]);
    expect(spot(turned, 'd')).toEqual([345, 205, 10, 100, 90]);
    expect(broken(turned)).toEqual([]);
    expect(ok(edit.dropItem(plan, 'a', defs)).items).toEqual([]);
  });
  it('a door of an outer wall stays when an inner wall goes', () => {
    const outer = door('o', 0, 600, 180);
    const both = room(wall('a', 200, 300), outer);
    expect(ok(edit.dropItem(both, 'a', defs)).items).toEqual([outer]);
  });
  it('slides along its wall, R opens it to the other side, and stays on it', () => {
    expect(spot(ok(edit.slideItem(plan, 'd', -90, defs)), 'd')).toEqual([200, 300, 100, 10, 0]);
    expect(spot(ok(edit.turnItem(plan, 'd', defs)), 'd')).toEqual([250, 300, 100, 10, 180]);
    expect(spot(ok(edit.resizeItem(plan, 'd', 300, 10, defs)), 'd')).toEqual([200, 300, 300, 10, 0]);
    expect(edit.resizeItem(plan, 'd', 320, 10, defs)).toEqual({ error: 'Δεν χωράει.' });
    expect(spot(ok(edit.moveItem(plan, 'd', 300, 600, defs)), 'd')).toEqual([300, 600, 100, 10, 180]);
  });
  it('a copy goes beside it on the same wall', () => {
    const next = ok(edit.copyItem(plan, 'd', defs, make));
    expect(next.items[2]).toMatchObject({ x: 350, y: 300 });
    expect(broken(next)).toEqual([]);
  });
  it('the wall cannot shrink from under a door, and no other wall may cross it', () => {
    const error = { error: 'Πόρτα ή παράθυρο θα έμενε έξω από τον τοίχο.' };
    expect(edit.resizeItem(plan, 'a', 120, 10, defs)).toEqual(error);
    expect(edit.stretchItem(plan, 'a', 'start', 300, defs)).toEqual(error);
    expect(ok(edit.stretchItem(plan, 'a', 'start', 250, defs)).items[0]).toMatchObject({ x: 250, w: 250 });
    const across: PlanItem = { id: 'c', k: 'part', x: 300, y: 200, w: 10, h: 200, r: 90 };
    expect(freeAt(plan, across, defs)).toBe(false);
    expect(freeAt(room(wall('a', 200, 300)), across, defs)).toBe(true);
  });
  it('a smaller room leaves the door on its inner wall', () => {
    expect(spot(ok(edit.resizeRoom(plan, 600, 500, defs)), 'd')).toEqual([250, 300, 100, 10, 0]);
    expect(edit.resizeRoom(plan, 400, 500, defs)).toHaveProperty('error');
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

function step(plan: Plan, rnd: (n: number) => number): Plan {
  const pick = <T>(list: readonly T[]) => list[rnd(list.length)];
  const walls = plan.items.filter((i) => i.k === 'part');
  const id = plan.items.length ? pick(walls.length && rnd(3) === 0 ? walls : plan.items).id : '';
  const k = pick(defs).k;
  // a point near an inner wall, so that doors land on walls often
  const at = () => {
    const p = walls.length && rnd(2) ? pick(walls) : null;
    return p ? { x: p.x + rnd(p.w) - 50, y: p.y + rnd(p.h) - 10 } : { x: rnd(1000) - 50, y: rnd(700) - 50 };
  };
  const dir = pick(['right', 'left', 'down', 'up'] as const);
  const row = () => {
    const r = edit.rowOf(plan, id, 1 + rnd(4), dir, rnd(50), defs, make);
    return edit.isPlanError(r) ? r : r.plan;
  };
  const actions = [
    () => edit.addItem(plan, defs, make, k),
    () => edit.addItem(plan, defs, make, k, at()),
    () => edit.addItem(plan, defs, make, pick(['door', 'win']), at()),
    () => edit.moveItem(plan, id, at().x, at().y, defs),
    () => edit.slideItem(plan, id, rnd(200) - 100, defs),
    () => edit.turnItem(plan, id, defs),
    () => edit.copyItem(plan, id, defs, make),
    row,
    () => edit.resizeItem(plan, id, 10 + rnd(500), 10 + rnd(300), defs),
    () => edit.stretchItem(plan, id, pick(['start', 'end'] as const), rnd(900), defs),
    () => (rnd(3) ? plan : edit.dropItem(plan, id, defs)),
    () => edit.resizeRoom(plan, 500 + rnd(600), 400 + rnd(400), defs),
  ];
  const r = pick(actions)();
  return edit.isPlanError(r) ? plan : r;
}

describe('random run', () => {
  it('after every one of 300 edits nothing is outside, overlaps or hangs in the air', () => {
    let onParts = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const rnd = random(seed);
      let plan = room();
      for (let n = 0; n < 300; n++) {
        plan = step(plan, rnd);
        expect(broken(plan), `seed ${seed}, edit ${n}`).toEqual([]);
        if (plan.items.some((d) => (d.k === 'door' || d.k === 'win') && !isOuter(plan, d))) onParts++;
      }
    }
    // the run did reach doors on inner walls
    expect(onParts).toBeGreaterThan(50);
  });
});
