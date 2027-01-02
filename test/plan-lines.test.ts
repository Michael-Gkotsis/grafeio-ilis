// Loose pieces, lines with points and the corners of a box: the rules of a sketch.
//
// Covering for: src/core/plan/{lines,loose,box}.ts and the loose rules of geometry.ts, groups.ts and edit.ts.
import { describe, expect, it } from 'vitest';
import { resizeBox, type Corner } from '../src/core/plan/box';
import { copyItem, dropItem, isPlanError, moveItem, resizeItem, turnItem, addItem } from '../src/core/plan/edit';
import { clash, gaps, snapTo } from '../src/core/plan/geometry';
import { contentOf } from '../src/core/plan/groups';
import {
  addPoint,
  boxOf,
  dropPoint,
  midsOf,
  movePoint,
  type Point,
  POINTS_MAX,
  pointsOf,
  setClosed,
  withPoints,
} from '../src/core/plan/lines';
import { drawOrder } from '../src/core/plan/loose';
import type { PieceDef, Plan, PlanItem } from '../src/core/plan/types';

const defs: PieceDef[] = [
  { k: 'fence', name: 'Περίφραξη', w: 200, h: 0, loose: true, line: true, layer: 2 },
  { k: 'house', name: 'Κτίριο', w: 100, h: 60, loose: true, layer: 1 },
  { k: 'ground', name: 'Χώρος', w: 300, h: 200, loose: true, area: true },
  { k: 'yard', name: 'Περίβολος', w: 300, h: 200, area: true },
  { k: 'tbl', name: 'Τραπέζι', w: 90, h: 50 },
];
const bare = (id: string, k: string, x: number, y: number, w = 100, h = 60): PlanItem => ({ id, k, x, y, w, h });
const line = (pts: Point[], id = 'f') => withPoints(bare(id, 'fence', 0, 0), pts);
const plan = (...items: PlanItem[]): Plan => ({ id: 'c', name: 'Σχέδιο', w: 1000, h: 600, items });
const ok = <T extends object>(r: T | { error: string }): T => {
  if (isPlanError(r)) throw new Error(r.error);
  return r as T;
};
const points = (p: Plan, id = 'f') => pointsOf(p.items.find((i) => i.id === id)!);
let seq = 0;
const make = (i: PlanItem): PlanItem => ({ ...i, id: 'n' + ++seq });

describe('loose pieces', () => {
  const house = bare('h', 'house', 100, 100);
  const other = bare('t', 'tbl', 100, 100, 90, 50);
  it('never clash, either way', () => {
    expect(clash(defs, house, other)).toBe(false);
    expect(clash(defs, other, house)).toBe(false);
    expect(ok(moveItem(plan(house, bare('h2', 'house', 400, 100)), 'h2', 100, 100, defs)).items).toHaveLength(2);
  });
  it('take nothing with them and nothing takes them along', () => {
    const inYard = bare('y', 'yard', 0, 0, 300, 200);
    const p = plan(bare('g', 'ground', 0, 0, 300, 200), inYard, house, other);
    expect(contentOf(p, p.items[0], defs)).toEqual([]);
    expect(contentOf(p, inYard, defs).map((i) => i.id)).toEqual(['t']);
    expect(ok(moveItem(p, 'g', 500, 300, defs)).items.filter((i, n) => i === p.items[n])).toHaveLength(3);
    expect(ok(copyItem(p, 'g', defs, make)).items).toHaveLength(5);
  });
  it('stick to the 10 grid only, are not measured, and stay inside', () => {
    const p = plan(house, bare('h2', 'house', 400, 100));
    expect(snapTo(p, house, 397, 3, defs)).toEqual({ x: 400, y: 0 });
    expect(gaps(p, other, defs).right).toBe(1000 - 190);
    expect(ok(moveItem(p, 'h', 5000, -5, defs)).items[0]).toMatchObject({ x: 900, y: 0 });
  });
  it('are drawn by their layer, the same layer in the order of the list', () => {
    const items = [
      line([
        [0, 0],
        [10, 0],
      ]),
      house,
      bare('g', 'ground', 0, 0),
      bare('h2', 'house', 0, 0),
      other,
    ];
    expect(drawOrder(items, defs).map((i) => i.id)).toEqual(['t', 'g', 'h', 'h2', 'f']);
  });
  it('a new one goes near the middle, the next one clear of it; a copy a little below and right', () => {
    let p = ok(addItem(plan(), defs, make, 'house'));
    expect(p.items[0]).toMatchObject({ x: 450, y: 270 });
    p = ok(addItem(p, defs, make, 'house'));
    const [a, b] = p.items;
    expect(b.x >= a.x + a.w || b.x + b.w <= a.x || b.y >= a.y + a.h || b.y + b.h <= a.y).toBe(true);
    const copy = ok(
      copyItem(
        plan(
          line([
            [900, 100],
            [1000, 100],
          ]),
        ),
        'f',
        defs,
        make,
      ),
    );
    expect(copy.items[1]).toMatchObject({ x: 880, y: 120, w: 100, h: 0 });
  });
});

describe('lines', () => {
  const start = plan(
    line([
      [100, 100],
      [300, 100],
    ]),
  );

  it('the box is the tight box of the points; a straight line has no height', () => {
    expect(start.items[0]).toMatchObject({
      x: 100,
      y: 100,
      w: 200,
      h: 0,
      pts: [
        [0, 0],
        [200, 0],
      ],
    });
    expect(
      boxOf([
        [30, 40],
        [10, 90],
      ]),
    ).toEqual({ x: 10, y: 40, w: 20, h: 50 });
  });
  it('a moved line changes only x and y; it does not turn or resize by its box', () => {
    const moved = ok(moveItem(start, 'f', 200, 300, defs));
    expect(moved.items[0]).toEqual({ ...start.items[0], x: 200, y: 300 });
    expect(turnItem(start, 'f', defs)).toBe(start);
    expect(resizeItem(start, 'f', 50, 50, defs)).toBe(start);
    expect(resizeBox(start, defs, 'f', 'se', 500, 500)).toBe(start);
    expect(ok(dropItem(start, 'f', defs)).items).toEqual([]);
  });
  it('move, add and drop a point, on the grid and inside the plan', () => {
    expect(points(movePoint(start, 'f', 1, 2000, -40))).toEqual([
      [100, 100],
      [1000, 0],
    ]);
    expect(movePoint(start, 'f', 1, 302, 98)).toBe(start);
    expect(movePoint(start, 'f', 7, 0, 0)).toBe(start);
    const three = ok(addPoint(start, 'f', 0, 203, 161));
    expect(points(three)).toEqual([
      [100, 100],
      [200, 160],
      [300, 100],
    ]);
    expect(points(ok(dropPoint(three, 'f', 1)))).toEqual(points(start));
    expect(dropPoint(start, 'f', 0)).toEqual({ error: 'Η γραμμή θέλει τουλάχιστον 2 σημεία.' });
  });
  it('closing needs 3 points; a closed line keeps 3 and has the closing side', () => {
    expect(isPlanError(setClosed(start, 'f', true))).toBe(true);
    expect(setClosed(start, 'f', false)).toBe(start);
    const three = ok(addPoint(start, 'f', 0, 200, 200));
    expect(midsOf(three.items[0])).toHaveLength(2);
    const closed = ok(setClosed(three, 'f', true));
    expect(midsOf(closed.items[0])).toEqual([
      [150, 150],
      [250, 150],
      [200, 100],
    ]);
    expect(points(ok(addPoint(closed, 'f', 2, 200, 50)))[3]).toEqual([200, 50]);
    expect(dropPoint(closed, 'f', 0)).toEqual({ error: 'Η γραμμή θέλει τουλάχιστον 3 σημεία.' });
    expect('closed' in ok(setClosed(closed, 'f', false)).items[0]).toBe(false);
  });
  it('has at most 200 points', () => {
    const many = plan(line(Array.from({ length: POINTS_MAX }, (_, i): Point => [i * 5, 0])));
    expect(isPlanError(addPoint(many, 'f', 0, 10, 10))).toBe(true);
  });
});

describe('resizeBox', () => {
  const p = plan({ ...bare('h', 'house', 200, 200, 60, 100), r: 90 });
  const box = (c: Corner, x: number, y: number) => ok(resizeBox(p, defs, 'h', c, x, y)).items[0];
  it('drags a corner, the opposite corner stays, at least 10, in the plan; the turn stays', () => {
    expect(box('se', 304, 398)).toMatchObject({ x: 200, y: 200, w: 100, h: 200, r: 90 });
    expect(box('nw', 150, 160)).toMatchObject({ x: 150, y: 160, w: 110, h: 140 });
    expect(box('ne', 5000, -50)).toMatchObject({ x: 200, y: 0, w: 800, h: 300 });
    expect(box('sw', 900, 0)).toMatchObject({ x: 250, y: 200, w: 10, h: 10 });
    expect(resizeBox(p, defs, 'h', 'se', 261, 299)).toBe(p);
  });
  it('is only for a loose piece', () => {
    const q = plan(bare('t', 'tbl', 0, 0, 90, 50));
    expect(resizeBox(q, defs, 't', 'se', 500, 500)).toBe(q);
  });
});

describe('random run', () => {
  // mulberry32: the same run on every machine
  const random = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  it('after every one of 200 line actions the box is tight, the points inside, all numbers on the grid', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const next = random(seed);
      const int = (n: number) => Math.floor(next() * n);
      let p = plan(
        line([
          [100, 100],
          [300, 100],
        ]),
      );
      for (let step = 0; step < 200; step++) {
        const count = p.items[0].pts!.length;
        const x = int(1300) - 150;
        const y = int(900) - 150;
        const done = [
          () => movePoint(p, 'f', int(count), x, y),
          () => addPoint(p, 'f', int(count), x, y),
          () => dropPoint(p, 'f', int(count)),
          () => setClosed(p, 'f', next() < 0.5),
        ][int(4)]();
        if (!isPlanError(done)) p = done;
        const item = p.items[0];
        const all = pointsOf(item);
        expect(all.length).toBeGreaterThanOrEqual(item.closed ? 3 : 2);
        expect(boxOf(all)).toEqual({ x: item.x, y: item.y, w: item.w, h: item.h });
        expect(all.every(([a, b]) => a >= 0 && b >= 0 && a <= p.w && b <= p.h)).toBe(true);
        expect([item.x, item.y, item.w, item.h, ...item.pts!.flat()].every((v) => v % 10 === 0)).toBe(true);
      }
    }
  });
});
