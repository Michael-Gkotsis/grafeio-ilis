// Areas: what may lie in them, and what moves, turns and is copied with them.
//
// Covering for: src/core/plan/ (areas).
import { describe, expect, it } from 'vitest';
import * as edit from '../src/core/plan/edit';
import { clash, firstFree, gaps, snapTo } from '../src/core/plan/geometry';
import { contentOf } from '../src/core/plan/groups';
import type { PlanItem } from '../src/core/plan/types';
import { broken, defs, door, make, ok, room, spot, wall } from './support/plan-walls';

const cage: PlanItem = { id: 'z', k: 'cage', x: 100, y: 100, w: 400, h: 300 };
const rack: PlanItem = { id: 'r', k: 'rack', x: 120, y: 120, w: 150, h: 30 };
// the front of the cage: a wall with a door, both in the area
const front = wall('a', 100, 380, 400);
const gate = door('d', 200, 380);
const outer = door('o', 100, 600, 180);
const plan = room(cage, rack, front, gate, outer);

describe('what lies in an area', () => {
  it('a piece is wholly in or wholly out; walls and doors may be half over the edge', () => {
    expect(clash(defs, cage, rack)).toBe(false);
    expect(clash(defs, cage, { ...rack, x: 400 })).toBe(true);
    expect(clash(defs, cage, { ...rack, x: 500 })).toBe(false);
    expect(clash(defs, cage, wall('w', 400, 200))).toBe(false);
    expect(clash(defs, cage, door('w', 50, 100))).toBe(false);
    expect(clash(defs, cage, { ...cage, id: 'y', x: 200 })).toBe(true);
    expect(edit.moveItem(plan, 'r', 40, 120, defs)).toEqual({ error: 'Πέφτει πάνω σε άλλο.' });
  });
  it('the content is the pieces inside, its walls and their doors, not a door of an outer wall', () => {
    const tall = room({ ...cage, h: 510 }, rack, front, gate, outer);
    expect(contentOf(tall, tall.items[0], defs).map((i) => i.id)).toEqual(['r', 'a', 'd']);
  });
  it('a new piece and a new area find their place', () => {
    expect(firstFree(room(cage), 150, 30, defs, 'rack')).toEqual({ x: 0, y: 0 });
    expect(firstFree({ ...room(cage), w: 500, h: 400 }, 150, 150, defs, 'rack')).toEqual({ x: 100, y: 100 });
    expect(ok(edit.addItem(room(rack), defs, make, 'cage')).items[1]).toMatchObject({ x: 270, y: 0 });
  });
  it('distances skip the area; a moving area does not stick to its own content', () => {
    expect(gaps(plan, rack, defs)).toEqual({ left: 120, right: 590, top: 120, bottom: 230 });
    expect(gaps(plan, cage, defs)).toMatchObject({ left: 100, right: 360, top: 100 });
    expect(snapTo(plan, cage, 123, 47, defs)).toEqual({ x: 120, y: 50 });
  });
});

describe('an area and its content', () => {
  it('moves as one step', () => {
    const next = ok(edit.moveItem(plan, 'z', 300, 150, defs));
    expect(['r', 'a', 'd'].map((id) => spot(next, id).slice(0, 2))).toEqual([
      [320, 170],
      [300, 430],
      [400, 430],
    ]);
    expect(spot(next, 'o')).toEqual(spot(plan, 'o'));
    expect(broken(next)).toEqual([]);
  });
  it('a move where something inside would collide is refused as a whole', () => {
    const table: PlanItem = { id: 't', k: 'bed', x: 600, y: 120, w: 200, h: 90 };
    const full = room(cage, rack, table);
    // the area would end before the table, the rack would not
    expect(edit.moveItem(room(cage, { ...rack, x: 340 }, table), 'z', 280, 100, defs)).toHaveProperty('error');
    expect(edit.moveItem(full, 'z', 450, 100, defs)).toEqual({ error: 'Πέφτει πάνω σε άλλο.' });
  });
  it('turns with its content', () => {
    const next = ok(edit.turnItem(plan, 'z', defs));
    expect(spot(next, 'z')).toEqual([150, 50, 300, 400, 90]);
    expect(spot(next, 'r')).toEqual([400, 70, 30, 150, 90]);
    expect(spot(next, 'a')).toEqual([160, 50, 10, 400, 90]);
    expect(spot(next, 'd')).toEqual([160, 150, 10, 100, 90]);
    expect(broken(next)).toEqual([]);
  });
  it('is copied with its content, and the copy of the area is the last piece', () => {
    const small = room({ ...cage, w: 300 }, rack, wall('a', 100, 380, 300), gate);
    const next = ok(edit.copyItem(small, 'z', defs, make));
    expect(next.items.slice(4).map((i) => [i.k, i.x])).toEqual([
      ['rack', 420],
      ['part', 400],
      ['door', 500],
      ['cage', 400],
    ]);
    expect(broken(next)).toEqual([]);
    const row = ok(edit.rowOf(small, 'z', 3, 'right', 100, defs, make));
    expect(row.placed).toBe(1);
    expect(row.plan.items).toHaveLength(8);
  });
  it('a resize moves nothing and may not cut a piece', () => {
    expect(ok(edit.resizeItem(plan, 'z', 450, 300, defs)).items.slice(1)).toEqual(plan.items.slice(1));
    expect(edit.resizeItem(plan, 'z', 100, 300, defs)).toEqual({ error: 'Θα έκοβε κάτι που είναι μέσα.' });
    expect(edit.resizeItem(plan, 'z', 400, 285, defs)).toEqual({ error: 'Θα έκοβε κάτι που είναι μέσα.' });
    expect(edit.resizeItem(plan, 'z', 400, 5, defs)).toEqual({ error: 'Πολύ μικρό.' });
    expect(ok(edit.resizeItem(room(cage, rack), 'z', 100, 10, defs)).items[0]).toMatchObject({ w: 100, h: 10 });
  });
  it('delete leaves the content', () => {
    expect(ok(edit.dropItem(plan, 'z', defs)).items).toEqual(plan.items.slice(1));
  });
});
