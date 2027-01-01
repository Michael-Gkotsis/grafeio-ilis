// Pure geometry of a floor plan: rectangles in cm, snapping, walls, free places, distances.
//
// Purpose: every rule of "where may a piece be" for the drawing tool (renderer/shared/ui/plan) and its edits (edit.ts).
// Does NOT: change a plan (edit.ts, groups.ts), draw, or know what a piece means. Four sorts of pieces (`PieceDef`):
//   `wall` (door, window: lies on an outer or an inner wall), `part` (an inner wall), `area` (a floor mark that other
//   pieces lie in), and free pieces (all others). `clash` says which two may not share their place.
// Owner layer: core/plan (pure).
// Why: the pointer, the keyboard and the ready layouts must agree on the same rules.
// Covering test: test/plan-geometry.test.ts, test/plan-walls.test.ts, test/plan-areas.test.ts.
import type { PieceDef, Plan, PlanItem, Turn } from './types';

/**
 * The kind of the inner wall, the same in every list of pieces: the drawing (which has no list) knows a wall by it.
 */
export const PART_KIND = 'part';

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

/** True for an inner wall. */
export const isPart = (defs: readonly PieceDef[], k: string): boolean => !!defs.find((d) => d.k === k)?.part;

/** True for an area of the floor. */
export const isArea = (defs: readonly PieceDef[], k: string): boolean => !!defs.find((d) => d.k === k)?.area;

/** True for a piece that shares its place freely (`PieceDef.loose`). */
export const isLoose = (defs: readonly PieceDef[], k: string): boolean => !!defs.find((d) => d.k === k)?.loose;

/** True when `b` is wholly in `a`. Touching edges count. */
export const within = (a: Rect, b: Rect): boolean => b.x1 >= a.x1 && b.y1 >= a.y1 && b.x2 <= a.x2 && b.y2 <= a.y2;

// True when the piece lies left to right (`r` 0 or 180).
const flat = (i: Pick<PlanItem, 'r'>): boolean => (i.r ?? 0) % 180 === 0;

/** True when the door or window lies on the inner wall: inside its rect and in the same direction. */
export const holds = (part: PlanItem, item: PlanItem): boolean =>
  flat(part) === flat(item) && within(rectOf(part), rectOf(item));

/** True when the door or window is flush with the outer wall that its `r` names. */
export function isOuter(room: RoomSize, i: PlanItem): boolean {
  const r = i.r ?? 0;
  if (r === 0) return i.y === 0;
  if (r === 180) return i.y + i.h === room.h;
  return r === 90 ? i.x + i.w === room.w : i.x === 0;
}

/** The inner wall of `parts` that a door or window lies on; undefined for one on an outer wall. */
export const hostOf = <I extends PlanItem>(room: RoomSize, item: PlanItem, parts: readonly I[]): I | undefined =>
  isOuter(room, item) ? undefined : parts.find((p) => p.id !== item.id && holds(p, item));

type Sort = 'wall' | 'part' | 'area' | 'free';
const sortOf = (defs: readonly PieceDef[], k: string): Sort => {
  const d = defs.find((p) => p.k === k);
  return d?.wall ? 'wall' : d?.part ? 'part' : d?.area ? 'area' : 'free';
};

/**
 * True when the two pieces may not be where they are together:
 * two doors or windows, two free pieces or two areas that share area; an inner wall over a free piece; an inner wall
 * over a door or window that does not lie on it; a free piece that is half over the edge of an area.
 */
export function clash(defs: readonly PieceDef[], a: PlanItem, b: PlanItem): boolean {
  if (!overlaps(rectOf(a), rectOf(b)) || isLoose(defs, a.k) || isLoose(defs, b.k)) return false;
  const sa = sortOf(defs, a.k);
  const sb = sortOf(defs, b.k);
  if (sa === sb) return sa !== 'part';
  const pair = (s: Sort, t: Sort) => (sa === s && sb === t) || (sa === t && sb === s);
  if (pair('free', 'part')) return true;
  if (pair('wall', 'part')) return sa === 'part' ? !holds(a, b) : !holds(b, a);
  if (pair('free', 'area')) return sa === 'area' ? !within(rectOf(a), rectOf(b)) : !within(rectOf(b), rectOf(a));
  return false;
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));

/** The piece moved as little as needed to be in the room, in whole cm. A piece wider than the room starts at 0. */
export function clampIn<I extends PlanItem>(room: RoomSize, item: I): I {
  return { ...item, x: Math.round(clamp(item.x, room.w - item.w)), y: Math.round(clamp(item.y, room.h - item.h)) };
}

/** One axis of a pointer move: the nearest edge within SNAP wins, else the 10 cm grid. */
export function snapAxis(at: number, edges: number[]): number {
  const near = edges.reduce<number | null>(
    (best, e) => (Math.abs(e - at) <= SNAP && (best === null || Math.abs(e - at) < Math.abs(best - at)) ? e : best),
    null,
  );
  return near ?? Math.round(at / SNAP) * SNAP;
}

/**
 * Where a free piece wanted at (x, y) goes: the nearest 10 cm, or flush with a wall or with an edge of another piece
 * (not a door or window, and not one that moves with an area) when that is within 10 cm. The result may still overlap or be outside: ask `freeAt` and `clampIn`.
 */
export function snapTo(
  plan: Plan,
  item: PlanItem,
  x: number,
  y: number,
  defs: readonly PieceDef[] = [],
): { x: number; y: number } {
  const area = isArea(defs, item.k);
  const others = isLoose(defs, item.k)
    ? []
    : plan.items.filter(
        (o) =>
          o.id !== item.id && !isWall(defs, o.k) && !isLoose(defs, o.k) && !(area && within(rectOf(item), rectOf(o))),
      );
  // why: a loose piece sticks to the grid only, also near the edge of the plan
  if (isLoose(defs, item.k)) return { x: Math.round(x / SNAP) * SNAP, y: Math.round(y / SNAP) * SNAP };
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

/** `r` is missing when it is 0, so a stored plan has one way to say it. */
export function withTurn<I extends PlanItem>(item: I, r: Turn): I {
  const { r: _old, ...rest } = item;
  return (r ? { ...rest, r } : rest) as I;
}

// The distance from (cx, cy) to the middle line of an inner wall.
function toPart(part: PlanItem, cx: number, cy: number): number {
  const across = flat(part);
  const u = across ? cx : cy;
  const from = across ? part.x : part.y;
  const end = across ? part.x + part.w : part.y + part.h;
  const mid = across ? part.y + part.h / 2 : part.x + part.w / 2;
  return Math.hypot(Math.max(from - u, 0, u - end), (across ? cy : cx) - mid);
}

// An inner wall that a door of `len` x `depth` can lie on. One that lies along an outer wall is left to that wall.
function takes(room: RoomSize, part: PlanItem, len: number, depth: number): boolean {
  const across = flat(part);
  const alongOuter = across ? part.y === 0 || part.y + part.h === room.h : part.x === 0 || part.x + part.w === room.w;
  return !alongOuter && (across ? part.w : part.h) >= len && (across ? part.h : part.w) >= depth;
}

// The door or window on the inner wall, opening to the side of (cx, cy). On the middle line the side stays.
function onPart<I extends PlanItem>(part: PlanItem, item: I, cx: number, cy: number): I {
  const across = flat(part);
  const { len, depth } = wallSize(item);
  const from = across ? part.x : part.y;
  const end = across ? part.x + part.w : part.y + part.h;
  const wanted = Math.round(((across ? cx : cy) - len / 2) / SNAP) * SNAP;
  const along = Math.max(from, Math.min(wanted, end - len));
  const deep = Math.floor(((across ? part.h : part.w) - depth) / 2) + (across ? part.y : part.x);
  const off = (across ? cy : cx) - (across ? part.y + part.h / 2 : part.x + part.w / 2);
  const same: Turn = flat(item) === across ? ((item.r ?? 0) as Turn) : across ? 0 : 90;
  const side: Turn = off === 0 ? same : across ? (off < 0 ? 180 : 0) : off < 0 ? 90 : 270;
  const next = {
    ...item,
    w: across ? len : depth,
    h: across ? depth : len,
    x: across ? along : deep,
    y: across ? deep : along,
  };
  return withTurn(next, side);
}

/**
 * A wall piece wanted with its top left corner at (x, y): it goes to the wall nearest to its centre, outer or inner,
 * lies along it, and its place on that wall is on the 10 cm grid.
 * @param room - with `items` (a plan) and `defs`, the inner walls count too
 */
export function onWall<I extends PlanItem>(
  room: RoomSize & { items?: readonly PlanItem[] },
  item: I,
  x: number,
  y: number,
  defs: readonly PieceDef[] = [],
): I {
  const cx = x + item.w / 2;
  const cy = y + item.h / 2;
  const sides: [number, Turn][] = [
    [cy, 0],
    [room.w - cx, 90],
    [room.h - cy, 180],
    [cx, 270],
  ];
  const [outer, wall] = sides.reduce((a, b) => (b[0] < a[0] ? b : a));
  const { len, depth } = wallSize(item);
  const part = (room.items ?? [])
    .filter((p) => p.id !== item.id && isPart(defs, p.k) && takes(room, p, len, depth))
    .reduce<PlanItem | null>((a, b) => (!a || toPart(b, cx, cy) < toPart(a, cx, cy) ? b : a), null);
  if (part && toPart(part, cx, cy) < outer) return onPart(part, item, cx, cy);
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

/** The first piece that `item` may not share its place with (see `clash`), or undefined. */
export function blockerOf<I extends PlanItem>(plan: Plan<I>, item: PlanItem, defs: readonly PieceDef[]): I | undefined {
  return plan.items.find((o) => o.id !== item.id && clash(defs, item, o));
}

/** True when the place of `item` is free (the room is not checked, see `inside`). */
export const freeAt = (plan: Plan, item: PlanItem, defs: readonly PieceDef[]): boolean => !blockerOf(plan, item, defs);

/** How far from the outer walls a new inner wall is first tried (cm), so that it does not hide in one. */
const PART_CLEAR = 60;

// The next x to try after `hit` stopped the place `c`, or null when it does not stop it. For a free piece an area
// is no block when the piece is wholly in it, so the jump may stop at the left edge of the area.
function past(hit: Rect, c: Rect, area: boolean): number | null {
  if (!overlaps(hit, c) || (area && within(hit, c))) return null;
  const goesIn = area && c.x1 < hit.x1 && c.y1 >= hit.y1 && c.y2 <= hit.y2 && c.x2 - c.x1 <= hit.x2 - hit.x1;
  return Math.ceil((goesIn ? hit.x1 : hit.x2) / SNAP) * SNAP;
}

/**
 * The first free place of a new piece of w x h cm, row by row from the top left on the 10 cm grid.
 * @param k - the kind of the new piece. A new area wants floor with nothing on it; a new inner wall stays clear of
 *   doors, windows and, when it can, of the outer walls. Missing = a free piece.
 * @returns null when there is none
 */
export function firstFree(
  plan: Plan,
  w: number,
  h: number,
  defs: readonly PieceDef[] = [],
  k = '',
): { x: number; y: number } | null {
  const me = sortOf(defs, k);
  const taken = plan.items.flatMap((o) => {
    const sort = sortOf(defs, o.k);
    if (isLoose(defs, o.k)) return [];
    if (sort === 'wall' && me !== 'part') return [];
    if (sort === 'part' && me === 'part') return [];
    if (sort === 'area' && me === 'part') return [];
    return [{ rect: rectOf(o), area: sort === 'area' && me === 'free' }];
  });
  const scan = (from: number) => {
    for (let y = from; y + h <= plan.h - from; y += SNAP) {
      for (let x = from; x + w <= plan.w - from; ) {
        const c = { x1: x, y1: y, x2: x + w, y2: y + h };
        let next: number | null = null;
        for (const t of taken) {
          next = past(t.rect, c, t.area);
          if (next !== null) break;
        }
        if (next === null) return { x, y };
        x = next;
      }
    }
    return null;
  };
  return (me === 'part' ? scan(PART_CLEAR) : null) ?? scan(0);
}

/**
 * The distance in cm from each side of `item` to the nearest thing in front of it: a free piece or an inner wall,
 * else the outer wall. For an area, other areas count too.
 */
export function gaps(plan: Plan, item: PlanItem, defs: readonly PieceDef[] = []): Gaps {
  const me = rectOf(item);
  const area = isArea(defs, item.k);
  const others = plan.items
    .filter((o) => o.id !== item.id && !isWall(defs, o.k) && !isLoose(defs, o.k) && (area || !isArea(defs, o.k)))
    .map(rectOf);
  const beside = others.filter((o) => o.y1 < me.y2 && me.y1 < o.y2);
  const over = others.filter((o) => o.x1 < me.x2 && me.x1 < o.x2);
  return {
    left: me.x1 - Math.max(0, ...beside.filter((o) => o.x2 <= me.x1).map((o) => o.x2)),
    right: Math.min(plan.w, ...beside.filter((o) => o.x1 >= me.x2).map((o) => o.x1)) - me.x2,
    top: me.y1 - Math.max(0, ...over.filter((o) => o.y2 <= me.y1).map((o) => o.y2)),
    bottom: Math.min(plan.h, ...over.filter((o) => o.y1 >= me.y2).map((o) => o.y1)) - me.y2,
  };
}
