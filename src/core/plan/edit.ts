// The actions on a floor plan: add, move, turn, copy, a row of copies, resize, delete, resize the room.
//
// Purpose: each function takes a plan and returns a NEW plan, or `{ error }` with a short Greek sentence for the user.
//   The plan it is given is never changed, so an undo is just the plan before.
// Does NOT: snap a pointer position (geometry.ts `snapTo`), store anything, or know what a piece means. The page's hook
//   `make` gives a new piece its id and its own fields (number, people). What goes with an area or an inner wall is
//   said by groups.ts.
// Owner layer: core/plan (pure).
// Why: every action keeps two rules in one place: all pieces are inside the room, and no two of them `clash`.
// Covering test: test/plan-edit.test.ts (examples and a seeded random run), test/plan-walls.test.ts,
//   test/plan-areas.test.ts.
import {
  atWall,
  blockerOf,
  clampIn,
  clash,
  firstFree,
  freeAt,
  hostOf,
  inside,
  isArea,
  isLoose,
  isPart,
  isWall,
  onWall,
  overlaps,
  rectOf,
  SNAP,
  wallSize,
  within,
  withTurn,
} from './geometry';
import {
  alongPart,
  carried,
  contentOf,
  hostIn,
  type PartEnd,
  partsOf,
  sameWall,
  stretched,
  turnedWith,
} from './groups';
import { looseCopyAt, looseSpot } from './loose';
import type { PieceDef, Plan, PlanItem, Turn } from './types';

/** Why an action was refused (a Greek sentence). */
export interface PlanError {
  error: string;
}

/** The new plan, or why not. */
export type PlanEdit<I extends PlanItem> = Plan<I> | PlanError;

/**
 * The page's hook for a new piece: returns the piece with a NEW id and with its own fields set. `item` is a bare piece
 * (put from the list) or a copy of a piece that has the page's fields, which the hook resets.
 */
export type MakeItem<I extends PlanItem> = (item: PlanItem & Partial<I>) => I;

/** The side a row of copies grows to. */
export type RowDir = 'right' | 'left' | 'down' | 'up';

/** The smallest and biggest inner side of a room, and the smallest side of a free piece (cm). */
export const ROOM_MIN = 150;
export const ROOM_MAX = 3000;
export const SIDE_MIN = 10;

const FULL = 'Δεν χωράει.';
const TAKEN = 'Πέφτει πάνω σε άλλο.';
const GONE = 'Δεν υπάρχει πια.';
const OFF_WALL = 'Πόρτα ή παράθυρο θα έμενε έξω από τον τοίχο.';
const CUTS = 'Θα έκοβε κάτι που είναι μέσα.';
/** The space left between an inner wall and its copy (cm). */
const COPY_CLEAR = 50;

/** True when an action was refused. */
export const isPlanError = (r: object): r is PlanError => 'error' in r;

const put = <I extends PlanItem>(plan: Plan<I>, item: I): Plan<I> => ({
  ...plan,
  items: plan.items.map((o) => (o.id === item.id ? item : o)),
});
const push = <I extends PlanItem>(plan: Plan<I>, item: I): Plan<I> => ({ ...plan, items: [...plan.items, item] });
const find = <I extends PlanItem>(plan: Plan<I>, id: string): I | undefined => plan.items.find((o) => o.id === id);
const fits = (plan: Plan, item: PlanItem, defs: readonly PieceDef[]) => inside(plan, item) && freeAt(plan, item, defs);
const checked = <I extends PlanItem>(plan: Plan<I>, item: I, defs: readonly PieceDef[]): PlanEdit<I> => {
  if (!inside(plan, item)) return { error: FULL };
  return blockerOf(plan, item, defs) ? { error: TAKEN } : put(plan, item);
};

// Several pieces to their new state at once: each must stay in the room and clash with none of the others.
function putAll<I extends PlanItem>(plan: Plan<I>, next: readonly I[], defs: readonly PieceDef[]): PlanEdit<I> {
  if (next.some((i) => !inside(plan, i))) return { error: FULL };
  const moved = new Map(next.map((i) => [i.id, i]));
  const rest = plan.items.filter((i) => !moved.has(i.id));
  if (next.some((i) => rest.some((o) => clash(defs, i, o)))) return { error: TAKEN };
  return { ...plan, items: plan.items.map((o) => moved.get(o.id) ?? o) };
}

// The first free place on a wall; a door looks at the bottom wall first, then left, top, right.
function firstOnWall<I extends PlanItem>(plan: Plan<I>, item: I, defs: readonly PieceDef[]): I | null {
  for (const wall of [180, 270, 0, 90] as Turn[]) {
    const length = wall % 180 === 0 ? plan.w : plan.h;
    for (let at = 0; at + wallSize(item).len <= length; at += SNAP) {
      const next = atWall(plan, item, wall, at);
      if (fits(plan, next, defs)) return next;
    }
  }
  return null;
}

/** Where to put a piece; with `w`, `h` and `r` it is the shape of a dragged wall piece, turned for its wall. */
export interface Spot {
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: PlanItem['r'];
}

// The piece with the size and turn of the spot, when the spot has them.
const shaped = <I extends PlanItem>(item: I, at: Spot): I =>
  at.w && at.h ? withTurn({ ...item, w: at.w, h: at.h }, (at.r ?? 0) as Turn) : item;

/** The place of a new piece: at `at` (top left), or the first free place when `at` is missing. Null = no room. */
export function placeNew<I extends PlanItem>(plan: Plan<I>, item: I, defs: readonly PieceDef[], at?: Spot): I | null {
  const wall = isWall(defs, item.k);
  if (at) {
    const next = wall
      ? onWall(plan, shaped(item, at), at.x, at.y, defs)
      : { ...item, x: Math.round(at.x), y: Math.round(at.y) };
    return fits(plan, next, defs) ? next : null;
  }
  if (wall) return firstOnWall(plan, item, defs);
  if (isLoose(defs, item.k)) return looseSpot(plan, item);
  const free = firstFree(plan, item.w, item.h, defs, item.k);
  return free && { ...item, ...free };
}

/**
 * A new piece of kind `k`, at `at` or at the first free place.
 * @param label - the name written on a plain piece
 */
export function addItem<I extends PlanItem>(
  plan: Plan<I>,
  defs: readonly PieceDef[],
  make: MakeItem<I>,
  k: string,
  at?: Spot,
  label?: string,
): PlanEdit<I> {
  const def = defs.find((d) => d.k === k);
  if (!def) return { error: GONE };
  const bare: PlanItem = { id: '', k, x: 0, y: 0, w: def.w, h: def.h, ...(label ? { label } : {}) };
  const made = make(bare as PlanItem & Partial<I>);
  const placed = placeNew(plan, made, defs, at);
  return placed ? push(plan, placed) : { error: at ? TAKEN : FULL };
}

/**
 * The piece with its top left corner at (x, y) cm, with all that goes with it. A free piece is kept in the room; a
 * wall piece goes to the nearest wall. No snapping here (`snapTo` does it for the pointer), so a 1 cm step of the
 * keyboard stays.
 * @param as - the shape of the dragged wall piece (it may have turned to another wall)
 */
export function moveItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  x: number,
  y: number,
  defs: readonly PieceDef[],
  as?: Spot,
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  const wall = isWall(defs, item.k);
  const next = wall ? onWall(plan, shaped(item, as ?? item), x, y, defs) : clampIn(plan, { ...item, x, y });
  if (next.x === item.x && next.y === item.y && next.r === item.r) return plan;
  return putAll(plan, carried(plan, item, next, defs), defs);
}

/** A wall piece `step` cm further along its wall (the keyboard; no snapping). */
export function slideItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  step: number,
  defs: readonly PieceDef[],
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  // an inner wall or an area never slides: it would leave its content behind
  if (isPart(defs, item.k) || isArea(defs, item.k)) return plan;
  const wall = (item.r ?? 0) as Turn;
  const at = (wall % 180 === 0 ? item.x : item.y) + step;
  const host = hostIn(plan, item, defs);
  const next = host ? alongPart(host, item, at) : atWall(plan, item, wall, at);
  if (!next) return { error: FULL };
  return next.x === item.x && next.y === item.y ? plan : checked(plan, next, defs);
}

/**
 * 90 degrees clockwise, with all that goes with it. A wall piece goes to the next outer wall, at the same distance
 * from its start when it fits; on an inner wall it opens to the other side.
 */
export function turnItem<I extends PlanItem>(plan: Plan<I>, id: string, defs: readonly PieceDef[]): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  if (item.pts) return plan;
  if (!isWall(defs, item.k)) return putAll(plan, turnedWith(plan, item, defs), defs);
  const other = (((item.r ?? 0) + 180) % 360) as Turn;
  if (hostIn(plan, item, defs)) return checked(plan, withTurn(item, other), defs);
  const wall = (((item.r ?? 0) + 90) % 360) as Turn;
  const next = atWall(plan, item, wall, (item.r ?? 0) % 180 === 0 ? item.x : item.y);
  return checked(plan, next, defs);
}

const STEP: Record<RowDir, [number, number]> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
const beside = <I extends PlanItem>(item: I, dir: RowDir, n: number, gap: number): I => ({
  ...item,
  x: item.x + STEP[dir][0] * n * (item.w + gap),
  y: item.y + STEP[dir][1] * n * (item.h + gap),
});

// What a copy takes with it: an area its content, every other piece only itself. The piece itself is last, so that
// the editor selects it.
const copied = <I extends PlanItem>(plan: Plan<I>, item: I, defs: readonly PieceDef[]): I[] =>
  isArea(defs, item.k) ? [...contentOf(plan, item, defs), item] : [item];

// New pieces like `group`, dx, dy away.
const copies = <I extends PlanItem>(group: readonly I[], dx: number, dy: number, make: MakeItem<I>): I[] =>
  group.map((o) => ({ ...make({ ...o }), x: o.x + dx, y: o.y + dy }));

// The plan with the new pieces, or null when one of them has no place there.
function withNew<I extends PlanItem>(plan: Plan<I>, next: readonly I[], defs: readonly PieceDef[]): Plan<I> | null {
  if (next.some((i) => !fits(plan, i, defs))) return null;
  return { ...plan, items: [...plan.items, ...next] };
}

// A place for the whole group on empty floor.
function elsewhere<I extends PlanItem>(
  plan: Plan<I>,
  item: I,
  group: readonly I[],
  defs: readonly PieceDef[],
  make: MakeItem<I>,
): Plan<I> | null {
  if (group.length === 1) {
    const placed = placeNew(plan, make({ ...item }), defs);
    return placed && push(plan, placed);
  }
  const free = firstFree(plan, item.w, item.h, defs, item.k);
  return free && withNew(plan, copies(group, free.x - item.x, free.y - item.y, make), defs);
}

/**
 * One more like `id`: next to it (right, below, left, above), else at the first free place. A copy of an area has a
 * copy of all that is in it.
 */
export function copyItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  defs: readonly PieceDef[],
  make: MakeItem<I>,
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  if (isLoose(defs, item.k)) return push(plan, looseCopyAt(plan, item, make({ ...item })));
  const group = copied(plan, item, defs);
  const gap = isPart(defs, item.k) ? COPY_CLEAR : 0;
  for (const dir of ['right', 'down', 'left', 'up'] as const) {
    const spot = beside(item, dir, 1, gap);
    if (!sameWall(plan, item, spot, defs)) continue;
    const next = withNew(plan, copies(group, spot.x - item.x, spot.y - item.y, make), defs);
    if (next) return next;
  }
  return elsewhere(plan, item, group, defs, make) ?? { error: FULL };
}

/**
 * Up to `n` more like `id` in a line, `gap` cm apart. The line stops at the wall or at the first piece in the way.
 * @returns the new plan and how many were placed; an error when none
 */
export function rowOf<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  n: number,
  dir: RowDir,
  gap: number,
  defs: readonly PieceDef[],
  make: MakeItem<I>,
): { plan: Plan<I>; placed: number } | PlanError {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  const group = copied(plan, item, defs);
  let next = plan;
  let placed = 0;
  for (let at = 1; at <= n; at++) {
    const spot = beside(item, dir, at, Math.max(0, Math.round(gap)));
    if (!inside(next, spot) || !sameWall(next, item, spot, defs)) break;
    const more = withNew(next, copies(group, spot.x - item.x, spot.y - item.y, make), defs);
    if (!more) break;
    next = more;
    placed = at;
  }
  return placed ? { plan: next, placed } : { error: FULL };
}

// A wall must still hold its doors and windows after it changed.
function keepsDoors<I extends PlanItem>(plan: Plan<I>, item: I, next: I, defs: readonly PieceDef[]): PlanEdit<I> {
  const doors = contentOf(plan, item, defs);
  const after = put(plan, next);
  if (doors.some((d) => !hostOf(after, d, [next]) && !hostIn(after, d, defs))) return { error: OFF_WALL };
  return checked(plan, next, defs);
}

// An area must not be left with half of a piece that was in it.
function keepsContent<I extends PlanItem>(plan: Plan<I>, item: I, next: I, defs: readonly PieceDef[]): PlanEdit<I> {
  const cut = contentOf(plan, item, defs).some(
    (o) => overlaps(rectOf(next), rectOf(o)) && !within(rectOf(next), rectOf(o)),
  );
  return cut ? { error: CUTS } : checked(plan, next, defs);
}

/**
 * New size of a piece. `length` is along the piece as it was with no turn (for a wall piece: along the wall), `width`
 * across it; an inner wall keeps its width. The top left corner stays unless the piece would leave the room. The
 * content of an area does not move.
 */
export function resizeItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  length: number,
  width: number,
  defs: readonly PieceDef[],
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  if (item.pts) return plan;
  const part = isPart(defs, item.k);
  const a = Math.round(length);
  const b = part ? wallSize(item).depth : Math.round(width);
  if (!(a >= SIDE_MIN && b >= (isArea(defs, item.k) ? SIDE_MIN : 1))) return { error: 'Πολύ μικρό.' };
  const across = (item.r ?? 0) % 180 === 0;
  const sized = { ...item, w: across ? a : b, h: across ? b : a };
  if (sized.w > plan.w || sized.h > plan.h) return { error: FULL };
  if (part) return keepsDoors(plan, item, clampIn(plan, sized), defs);
  if (isArea(defs, item.k)) return keepsContent(plan, item, clampIn(plan, sized), defs);
  if (!isWall(defs, item.k)) return checked(plan, clampIn(plan, sized), defs);
  const at = across ? item.x : item.y;
  const host = hostIn(plan, item, defs);
  const next = host ? alongPart(host, sized, at) : atWall(plan, sized, (item.r ?? 0) as Turn, at);
  return next ? checked(plan, next, defs) : { error: FULL };
}

/** One end of an inner wall to `to` cm along it; the other end and its doors and windows stay where they are. */
export function stretchItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  end: PartEnd,
  to: number,
  defs: readonly PieceDef[],
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item || !isPart(defs, item.k)) return { error: GONE };
  const next = stretched(plan, item, end, to);
  return next.w === item.w && next.h === item.h ? plan : keepsDoors(plan, item, next, defs);
}

/** The plan without the piece. The doors and windows of an inner wall go with it; what is in an area stays. */
export function dropItem<I extends PlanItem>(plan: Plan<I>, id: string, defs: readonly PieceDef[] = []): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  const rest = partsOf(plan, defs).filter((p) => p.id !== id);
  const doors = isPart(defs, item.k) ? contentOf(plan, item, defs).filter((d) => !hostOf(plan, d, rest)) : [];
  const gone = new Set([id, ...doors.map((d) => d.id)]);
  return { ...plan, items: plan.items.filter((o) => !gone.has(o.id)) };
}

/** New inner size of the room. Wall pieces stay on their wall (outer or inner); refused when a piece would not be inside. */
export function resizeRoom<I extends PlanItem>(
  plan: Plan<I>,
  w: number,
  h: number,
  defs: readonly PieceDef[],
): PlanEdit<I> {
  const size = { w: Math.round(w), h: Math.round(h) };
  const ok = [size.w, size.h].every((v) => v >= ROOM_MIN && v <= ROOM_MAX);
  if (!ok) return { error: `Από ${String(ROOM_MIN / 100).replace('.', ',')} ως ${ROOM_MAX / 100} μέτρα.` };
  const items = plan.items.map((i) =>
    isWall(defs, i.k) && !hostIn(plan, i, defs)
      ? atWall(size, i, (i.r ?? 0) as Turn, (i.r ?? 0) % 180 === 0 ? i.x : i.y)
      : i,
  );
  const next = { ...plan, ...size, items };
  if (items.some((i) => !inside(next, i))) return { error: 'Κάτι θα έμενε έξω. Μετακίνησέ το πρώτα.' };
  if (items.some((i) => isWall(defs, i.k) && blockerOf(next, i, defs)))
    return { error: 'Η πόρτα ή το παράθυρο θα έπεφτε πάνω σε άλλο.' };
  return next;
}
