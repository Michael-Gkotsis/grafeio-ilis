// Pure geometry of a floor plan: rectangles in cm, snapping, walls, free places, distances.
//
// Purpose: every rule of "where may a piece be" for the drawing tool (renderer/shared/ui/plan) and its edits (edit.ts).
// Does NOT: change a plan (edit.ts), draw, or know what a piece means. A piece "of a wall" is one whose
//   `PieceDef.wall` is set: it never collides with a free piece, only with another wall piece.
// Owner layer: core/plan (pure).
// Why: the pointer, the keyboard and the ready layouts must agree on the same rules.
// Covering test: test/plan-geometry.test.ts.
import type { PieceDef, Plan, PlanItem, Turn } from './types';

/** The step of a pointer move, and how near an edge must be to stick to it (cm). */
export const SNAP = 10;

/** The rectangle of a piece: left, top, right, bottom (cm). */
export interface Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** The inner size of the room (cm). */
export interface RoomSize {
  w: number;
  h: number;
}

/** Free distance to the nearest wall or piece on each side (cm). */
export interface Gaps {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The rectangle of a piece. */
export const rectOf = (i: Pick<PlanItem, 'x' | 'y' | 'w' | 'h'>): Rect => ({
  x1: i.x,
  y1: i.y,
  x2: i.x + i.w,
  y2: i.y + i.h,
});

/** True when two rectangles share area. Touching edges do not count. */
export const overlaps = (a: Rect, b: Rect): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

/** True when the piece is wholly in the room. */
export const inside = (room: RoomSize, i: Pick<PlanItem, 'x' | 'y' | 'w' | 'h'>): boolean =>
  i.x >= 0 && i.y >= 0 && i.x + i.w <= room.w && i.y + i.h <= room.h;

/** True for a piece of a wall (door, window). An unknown `k` is a free piece. */
export const isWall = (defs: readonly PieceDef[], k: string): boolean => !!defs.find((d) => d.k === k)?.wall;

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));

/** The piece moved as little as needed to be in the room, in whole cm. A piece wider than the room starts at 0. */
export function clampIn<I extends PlanItem>(room: RoomSize, item: I): I {
  return { ...item, x: Math.round(clamp(item.x, room.w - item.w)), y: Math.round(clamp(item.y, room.h - item.h)) };
}

// One axis of `snapTo`: the nearest edge within SNAP wins, else the grid.
function snapAxis(at: number, edges: number[]): number {
  const near = edges.reduce<number | null>(
    (best, e) => (Math.abs(e - at) <= SNAP && (best === null || Math.abs(e - at) < Math.abs(best - at)) ? e : best),
    null,
  );
  return near ?? Math.round(at / SNAP) * SNAP;
}

/**
 * Where a free piece wanted at (x, y) goes: the nearest 10 cm, or flush with a wall or with an edge of another free
 * piece when that is within 10 cm. The result may still overlap or be outside: ask `freeAt` and `clampIn`.
 */
export function snapTo(
  plan: Plan,
  item: PlanItem,
  x: number,
  y: number,
  defs: readonly PieceDef[] = [],
): { x: number; y: number } {
  const others = plan.items.filter((o) => o.id !== item.id && !isWall(defs, o.k));
  return {
    x: snapAxis(x, [0, plan.w - item.w, ...others.flatMap((o) => [o.x, o.x + o.w, o.x - item.w, o.x + o.w - item.w])]),
    y: snapAxis(y, [0, plan.h - item.h, ...others.flatMap((o) => [o.y, o.y + o.h, o.y - item.h, o.y + o.h - item.h])]),
  };
}

/** The length of a wall piece along its wall, and its thickness. */
export function wallSize(item: PlanItem): { len: number; depth: number } {
  const across = (item.r ?? 0) % 180 === 0;
  return across ? { len: item.w, depth: item.h } : { len: item.h, depth: item.w };
}

/** A wall piece on wall `wall` (0 top, 90 right, 180 bottom, 270 left), starting at `at` cm along it. */
export function atWall<I extends PlanItem>(room: RoomSize, item: I, wall: Turn, at: number): I {
  const { len, depth } = wallSize(item);
  const across = wall % 180 === 0;
  const along = Math.round(clamp(at, (across ? room.w : room.h) - len));
  const next = {
    ...item,
    w: across ? len : depth,
    h: across ? depth : len,
    x: across ? along : wall === 90 ? room.w - depth : 0,
    y: across ? (wall === 180 ? room.h - depth : 0) : along,
  };
  return withTurn(next, wall);
}

// `r` is missing when it is 0, so a stored plan has one way to say it.
function withTurn<I extends PlanItem>(item: I, r: Turn): I {
  const { r: _old, ...rest } = item;
  return (r ? { ...rest, r } : rest) as I;
}

/**
 * A wall piece wanted with its top left corner at (x, y): it goes to the wall nearest to its centre, lies along it,
 * and its place on that wall is on the 10 cm grid.
 */
export function onWall<I extends PlanItem>(room: RoomSize, item: I, x: number, y: number): I {
  const cx = x + item.w / 2;
  const cy = y + item.h / 2;
  const sides: [number, Turn][] = [
    [cy, 0],
    [room.w - cx, 90],
    [room.h - cy, 180],
    [cx, 270],
  ];
  const [, wall] = sides.reduce((a, b) => (b[0] < a[0] ? b : a));
  const { len } = wallSize(item);
  const centre = wall % 180 === 0 ? cx : cy;
  return atWall(room, item, wall, Math.round((centre - len / 2) / SNAP) * SNAP);
}

/** The free piece turned 90 degrees clockwise around its centre, kept in the room. */
export function turned<I extends PlanItem>(item: I, room: RoomSize): I {
  const next = {
    ...item,
    w: item.h,
    h: item.w,
    x: item.x + (item.w - item.h) / 2,
    y: item.y + (item.h - item.w) / 2,
  };
  return clampIn(room, withTurn(next, (((item.r ?? 0) + 90) % 360) as Turn));
}

/** The first piece that `item` may not share its place with, or undefined. */
export function blockerOf<I extends PlanItem>(plan: Plan<I>, item: PlanItem, defs: readonly PieceDef[]): I | undefined {
  const wall = isWall(defs, item.k);
  const r = rectOf(item);
  return plan.items.find((o) => o.id !== item.id && isWall(defs, o.k) === wall && overlaps(r, rectOf(o)));
}

/** True when the place of `item` is free (the room is not checked, see `inside`). */
export const freeAt = (plan: Plan, item: PlanItem, defs: readonly PieceDef[]): boolean => !blockerOf(plan, item, defs);

/**
 * The first free place of a new free piece of w x h cm, row by row from the top left on the 10 cm grid.
 * @returns null when there is none
 */
export function firstFree(
  plan: Plan,
  w: number,
  h: number,
  defs: readonly PieceDef[] = [],
): { x: number; y: number } | null {
  const walls = new Set(defs.filter((d) => d.wall).map((d) => d.k));
  const taken = plan.items.filter((o) => !walls.has(o.k)).map(rectOf);
  for (let y = 0; y + h <= plan.h; y += SNAP) {
    for (let x = 0; x + w <= plan.w; ) {
      const hit = taken.find((t) => overlaps(t, { x1: x, y1: y, x2: x + w, y2: y + h }));
      if (!hit) return { x, y };
      x = Math.ceil(hit.x2 / SNAP) * SNAP;
    }
  }
  return null;
}

/** The distance in cm from each side of `item` to the nearest free piece in front of it, else to the wall. */
export function gaps(plan: Plan, item: PlanItem, defs: readonly PieceDef[] = []): Gaps {
  const me = rectOf(item);
  const others = plan.items.filter((o) => o.id !== item.id && !isWall(defs, o.k)).map(rectOf);
  const beside = others.filter((o) => o.y1 < me.y2 && me.y1 < o.y2);
  const over = others.filter((o) => o.x1 < me.x2 && me.x1 < o.x2);
  return {
    left: me.x1 - Math.max(0, ...beside.filter((o) => o.x2 <= me.x1).map((o) => o.x2)),
    right: Math.min(plan.w, ...beside.filter((o) => o.x1 >= me.x2).map((o) => o.x1)) - me.x2,
    top: me.y1 - Math.max(0, ...over.filter((o) => o.y2 <= me.y1).map((o) => o.y2)),
    bottom: Math.min(plan.h, ...over.filter((o) => o.y1 >= me.y2).map((o) => o.y1)) - me.y2,
  };
}
