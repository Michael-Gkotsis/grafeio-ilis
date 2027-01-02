// Pieces that go together: what lies in an area or on an inner wall, and how it moves, turns and stretches with it.
//
// Purpose: `contentOf`, `carried` (move), `turnedWith` (turn) and `stretched` (one end of an inner wall); for the doors
//   and windows of an inner wall also `partsOf`, `hostIn`, `alongPart` and `sameWall`.
// Does NOT: check a place (edit.ts does, with geometry.ts `clash`) or draw.
// Owner layer: core/plan (pure).
// Why: the actions and the preview of a drag must take the same pieces with them.
// Covering test: test/plan-walls.test.ts, test/plan-areas.test.ts.
import {
  holds,
  hostOf,
  isArea,
  isLoose,
  isOuter,
  isPart,
  isWall,
  rectOf,
  type RoomSize,
  turned,
  wallSize,
  within,
  withTurn,
} from './geometry';
import type { PieceDef, Plan, PlanItem, Turn } from './types';

/** The shortest inner wall (cm). */
export const PART_MIN = 10;

/** An end of an inner wall: at the left or top, or at the right or bottom. */
export type PartEnd = 'start' | 'end';

/**
 * What goes with `item`: for an area every free piece and inner wall that is wholly in it, for an inner wall itself;
 * and every door or window that lies on one of those walls. A door of an outer wall stays.
 */
export function contentOf<I extends PlanItem>(plan: Plan<I>, item: PlanItem, defs: readonly PieceDef[]): I[] {
  const area = isArea(defs, item.k);
  if (isLoose(defs, item.k) || (!area && !isPart(defs, item.k))) return [];
  const others = plan.items.filter((o) => o.id !== item.id && !isLoose(defs, o.k));
  const inArea = area
    ? others.filter((o) => !isWall(defs, o.k) && !isArea(defs, o.k) && within(rectOf(item), rectOf(o)))
    : [];
  const walls: PlanItem[] = area ? inArea.filter((o) => isPart(defs, o.k)) : [item];
  const doors = others.filter((o) => isWall(defs, o.k) && !isOuter(plan, o) && walls.some((p) => holds(p, o)));
  return [...inArea, ...doors];
}

/** The pieces that change when `item` becomes `next` by a move: itself first, then its content, shifted the same. */
export function carried<I extends PlanItem>(plan: Plan<I>, item: I, next: I, defs: readonly PieceDef[]): I[] {
  const dx = next.x - item.x;
  const dy = next.y - item.y;
  return [next, ...contentOf(plan, item, defs).map((o) => ({ ...o, x: o.x + dx, y: o.y + dy }))];
}

// A piece of the box `from` after that box turned 90 degrees clockwise into `to`.
function rotateIn<I extends PlanItem>(from: PlanItem, to: PlanItem, o: I): I {
  const next = { ...o, w: o.h, h: o.w, x: to.x + (from.y + from.h - o.y - o.h), y: to.y + (o.x - from.x) };
  return withTurn(next, (((o.r ?? 0) + 90) % 360) as Turn);
}

/** The pieces that change when `item` turns 90 degrees clockwise: itself first, then its content. */
export function turnedWith<I extends PlanItem>(plan: Plan<I>, item: I, defs: readonly PieceDef[]): I[] {
  const next = turned(item, plan);
  return [next, ...contentOf(plan, item, defs).map((o) => rotateIn(item, next, o))];
}

/**
 * The inner wall with the end `end` dragged to `to` cm (along the wall, from the top left of the room). The other end
 * stays; the wall stays in the room and at least `PART_MIN` long.
 */
export function stretched<I extends PlanItem>(room: RoomSize, item: I, end: PartEnd, to: number): I {
  const across = (item.r ?? 0) % 180 === 0;
  const a = across ? item.x : item.y;
  const b = a + (across ? item.w : item.h);
  const at = Math.round(to);
  const from = end === 'start' ? Math.max(0, Math.min(at, b - PART_MIN)) : a;
  const till = end === 'end' ? Math.min(across ? room.w : room.h, Math.max(at, a + PART_MIN)) : b;
  return across ? { ...item, x: from, w: till - from } : { ...item, y: from, h: till - from };
}

/** The inner walls of a plan. */
export const partsOf = <I extends PlanItem>(plan: Plan<I>, defs: readonly PieceDef[]): I[] =>
  plan.items.filter((i) => isPart(defs, i.k));

/** The inner wall that a door or window lies on, if it is not on an outer wall. */
export const hostIn = <I extends PlanItem>(plan: Plan<I>, item: PlanItem, defs: readonly PieceDef[]): I | undefined =>
  hostOf(plan, item, partsOf(plan, defs));

/** A door or window of the inner wall `host` at `at` cm, kept on that wall; null when it is longer than the wall. */
export function alongPart<I extends PlanItem>(host: PlanItem, item: I, at: number): I | null {
  const across = (host.r ?? 0) % 180 === 0;
  const from = across ? host.x : host.y;
  const room = (across ? host.w : host.h) - wallSize(item).len;
  if (room < 0) return null;
  const along = Math.round(Math.max(from, Math.min(at, from + room)));
  return across ? { ...item, x: along } : { ...item, y: along };
}

/** True when `c`, a copy of `item`, is on the same wall as `item`. True for a piece that is no door or window. */
export function sameWall(plan: Plan, item: PlanItem, c: PlanItem, defs: readonly PieceDef[]): boolean {
  if (!isWall(defs, item.k)) return true;
  const host = hostIn(plan, item, defs);
  return host ? hostIn(plan, c, defs)?.id === host.id : isOuter(plan, c);
}
