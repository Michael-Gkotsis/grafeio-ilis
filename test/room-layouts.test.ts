// The ready layouts of a θάλαμος for many room sizes: inside the room, no overlap, the door free, numbers unique.
import { describe, expect, it } from 'vitest';
import type { RoomItem } from '../src/core/model/roomPlan';
import { layoutFit, layoutItems, LAYOUTS, layoutWant, type LayoutWant } from '../src/core/rooms/layouts';
import { noProblem } from '../src/core/rooms/numbers';
import { isBed, isLock } from '../src/core/rooms/pieces';

const WANT: LayoutWant = { bunks: 10, singles: 0, lockers: 20, gap: 30 };
const make = (id: (typeof LAYOUTS)[number]['id'], w: number, h: number, want = WANT) => {
  let n = 0;
  return layoutItems(id, { w, h }, want, () => 'i' + ++n);
};
type Box = { x: number; y: number; w: number; h: number };
const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** What is wrong with a layout, as text. */
function faults(items: RoomItem[], w: number, h: number): string[] {
  const out = items.filter((i) => i.x < 0 || i.y < 0 || i.x + i.w > w || i.y + i.h > h).map((i) => 'outside ' + i.k);
  const solid = items.filter((i) => i.k !== 'door' && i.k !== 'win');
  const over = solid.flatMap((a, i) =>
    solid
      .slice(i + 1)
      .filter((b) => hit(a, b))
      .map((b) => `${a.k} over ${b.k}`),
  );
  const door = items.find((i) => i.k === 'door')!;
  const front = { x: door.x, y: h - 100, w: 100, h: 100 };
  const blocked = solid.filter((i) => hit(i, front)).map((i) => 'door blocked by ' + i.k);
  const why = noProblem({ items });
  const slots = items.filter((i) => (isBed(i.k) || isLock(i.k)) && !i.slots?.length).map((i) => 'no places ' + i.k);
  const ids = new Set(items.map((i) => i.id)).size === items.length ? [] : ['double id'];
  return [...out, ...over, ...blocked, ...(why ? [why] : []), ...slots, ...ids];
}

describe('ready layouts', () => {
  it('have the names of the screen', () => {
    expect(LAYOUTS.map((l) => l.id)).toEqual(['bunks2', 'singles2', 'mixed', 'bunkLock', 'center', 'empty']);
    for (const l of LAYOUTS) expect(l.name).toMatch(/\p{Script=Greek}/u);
  });
  it('give the people of the drawing in a 9 x 6,10 m room', () => {
    const beds = LAYOUTS.map((l) => layoutFit(make(l.id, 900, 610)).beds);
    expect(beds).toEqual([20, 10, 15, 16, 20, 0]);
    for (const l of LAYOUTS.slice(0, 5)) expect(layoutFit(make(l.id, 900, 610)).lockers, l.id).toBe(20);
  });
  it('are right for many room sizes and wishes', () => {
    const wants: LayoutWant[] = [
      WANT,
      { bunks: 3, singles: 4, lockers: 5, gap: 0 },
      { bunks: 40, singles: 40, lockers: 90, gap: 100 },
    ];
    const bad: string[] = [];
    for (const l of LAYOUTS)
      for (const want of wants)
        for (let w = 150; w <= 1500; w += 70)
          for (let h = 150; h <= 1200; h += 90) {
            const items = make(l.id, w, h, want);
            const fit = layoutFit(items);
            const need = layoutWant(l.id, want);
            const more = fit.bunks > need.bunks || fit.singles > need.singles || fit.lockers > need.lockers;
            const f = [...faults(items, w, h), ...(more ? ['more than asked'] : [])];
            if (f.length) bad.push(`${l.id} ${w}x${h}: ${f[0]}`);
          }
    expect(bad.slice(0, 5)).toEqual([]);
  });
  it('number the left row first, and put a door and two windows', () => {
    const items = make('bunks2', 860, 610);
    const left = items.filter((i) => i.k === 'bed2' && i.x < 400);
    expect(left.map((i) => i.no)).toEqual(['1', '2', '3', '4', '5']);
    expect(left.every((i) => i.r === undefined)).toBe(true);
    expect(items.filter((i) => i.k === 'bed2' && i.x > 400).every((i) => i.r === 180)).toBe(true);
    expect(items.filter((i) => i.k === 'win').map((i) => i.r)).toEqual([270, 90]);
    expect(items.filter((i) => i.k === 'door')).toHaveLength(1);
    expect(make('empty', 860, 610)).toHaveLength(3);
  });
  it('keep the gap between beds', () => {
    const beds = make('bunks2', 860, 900, { ...WANT, gap: 60 }).filter((i) => i.k === 'bed2' && i.x < 400);
    const ys = beds.map((b) => b.y).sort((a, b) => a - b);
    expect(ys.slice(1).map((y, i) => y - ys[i] - 90)).toEqual(ys.slice(1).map(() => 60));
  });
});
