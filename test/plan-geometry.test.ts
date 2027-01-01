// The floor plan: rectangles, snapping, walls, free places, distances, metres.
//
// Covering for: src/core/plan/geometry.ts, src/renderer/shared/ui/plan/metres.ts.
import { describe, expect, it } from 'vitest';
import {
  clampIn,
  firstFree,
  freeAt,
  gaps,
  inside,
  onWall,
  overlaps,
  rectOf,
  snapTo,
  turned,
} from '../src/core/plan/geometry';
import type { PieceDef, Plan, PlanItem } from '../src/core/plan/types';
import { metres, parseMetres } from '../src/renderer/shared/ui/plan/metres';

const defs: PieceDef[] = [
  { k: 'bed', name: 'Κρεβάτι', w: 200, h: 90 },
  { k: 'door', name: 'Πόρτα', w: 100, h: 10, wall: true },
];
const bed = (id: string, x: number, y: number): PlanItem => ({ id, k: 'bed', x, y, w: 200, h: 90 });
const door: PlanItem = { id: 'd', k: 'door', x: 0, y: 390, w: 100, h: 10, r: 180 };
const room = (...items: PlanItem[]): Plan => ({ id: 'r', name: 'Θάλαμος', w: 600, h: 400, items });

describe('rectangles', () => {
  it('touching is not overlapping', () => {
    expect(overlaps(rectOf(bed('a', 0, 0)), rectOf(bed('b', 200, 0)))).toBe(false);
    expect(overlaps(rectOf(bed('a', 0, 0)), rectOf(bed('b', 199, 0)))).toBe(true);
  });
  it('inside and clampIn', () => {
    expect(inside(room(), bed('a', 400, 310))).toBe(true);
    expect(inside(room(), bed('a', 401, 310))).toBe(false);
    expect(clampIn(room(), bed('a', -30, 390.4))).toMatchObject({ x: 0, y: 310 });
  });
});

describe('snapTo', () => {
  const plan = room(bed('a', 13, 103), door);
  it('goes to the nearest 10 cm', () => {
    expect(snapTo(plan, bed('b', 0, 0), 333, 247, defs)).toEqual({ x: 330, y: 250 });
  });
  it('sticks to a wall', () => {
    expect(snapTo(plan, bed('b', 0, 0), 394, 3, defs)).toEqual({ x: 400, y: 0 });
  });
  it('lines up with a neighbour and abuts it, but not with a door', () => {
    expect(snapTo(plan, bed('b', 0, 0), 218, 200, defs)).toEqual({ x: 213, y: 193 });
    expect(snapTo(plan, bed('b', 0, 0), 18, 280, defs)).toEqual({ x: 13, y: 280 });
  });
});

describe('walls and turns', () => {
  it('a wall piece goes to the nearest wall and lies along it', () => {
    expect(onWall(room(), door, 570, 100)).toMatchObject({ x: 590, y: 60, w: 10, h: 100, r: 90 });
    const top = onWall(room(), door, 203, 5);
    expect(top).toMatchObject({ x: 200, y: 0, w: 100, h: 10 });
    expect(top.r).toBeUndefined();
    expect(onWall(room(), door, -40, 900)).toMatchObject({ x: 0, y: 390, r: 180 });
  });
  it('turns around the centre and stays in the room', () => {
    expect(turned(bed('a', 200, 100), room())).toMatchObject({ x: 255, y: 45, w: 90, h: 200, r: 90 });
    expect(turned(bed('a', 400, 0), room())).toMatchObject({ x: 455, y: 0, r: 90 });
    expect(turned({ ...bed('a', 0, 0), r: 270 }, room()).r).toBeUndefined();
  });
});

describe('free places and distances', () => {
  it('a wall piece never collides with a free piece', () => {
    const plan = room(bed('a', 0, 310), door);
    expect(freeAt(plan, bed('b', 300, 310), defs)).toBe(true);
    expect(freeAt(plan, bed('b', 100, 300), defs)).toBe(false);
    expect(freeAt(plan, { ...door, id: 'e', x: 50 }, defs)).toBe(false);
    expect(freeAt(plan, { ...door, id: 'e', x: 100 }, defs)).toBe(true);
  });
  it('the first free place, row by row', () => {
    expect(firstFree(room(), 200, 90, defs)).toEqual({ x: 0, y: 0 });
    expect(firstFree(room(bed('a', 0, 0), door), 200, 90, defs)).toEqual({ x: 200, y: 0 });
    expect(firstFree(room(bed('a', 0, 0), bed('b', 200, 0), bed('c', 400, 0)), 200, 90, defs)).toEqual({ x: 0, y: 90 });
    expect(firstFree(room(), 700, 90, defs)).toBeNull();
  });
  it('gaps to the nearest piece or wall on each side', () => {
    const me = bed('a', 100, 150);
    const plan = room(me, bed('b', 330, 200), bed('c', 100, 20), door);
    expect(gaps(plan, me, defs)).toEqual({ left: 100, right: 30, top: 40, bottom: 160 });
  });
});

describe('metres', () => {
  it('shows and reads metres with a comma', () => {
    expect(metres(860)).toBe('8,60 μ');
    expect(metres(5)).toBe('0,05 μ');
    expect(['8,6', '8.60 μ', '8', ',5 m'].map(parseMetres)).toEqual([860, 860, 800, 50]);
    expect(['', 'οκτώ', '-3', '8,6,1'].map(parseMetres)).toEqual([null, null, null, null]);
  });
});
