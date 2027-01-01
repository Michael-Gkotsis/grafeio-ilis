// The actions on a floor plan: add, move, turn, copy, a row of copies, resize, delete, resize the room.
//
// Purpose: each function takes a plan and returns a NEW plan, or `{ error }` with a short Greek sentence for the user.
//   The plan it is given is never changed, so an undo is just the plan before.
// Does NOT: snap a pointer position (geometry.ts `snapTo`), store anything, or know what a piece means. The page's hook
//   `make` gives a new piece its id and its own fields (number, people).
// Owner layer: core/plan (pure).
// Why: every action keeps two rules in one place: all pieces are inside the room, and no two free pieces (or two wall
//   pieces) share area.
// Covering test: test/plan-edit.test.ts (examples and a seeded random run).
import {
  atWall,
  blockerOf,
  clampIn,
  firstFree,
  freeAt,
  inside,
  isWall,
  onWall,
  SNAP,
  turned,
  wallSize,
} from './geometry';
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

/** The place of a new piece: at `at` (top left), or the first free place when `at` is missing. Null = no room. */
export function placeNew<I extends PlanItem>(
  plan: Plan<I>,
  item: I,
  defs: readonly PieceDef[],
  at?: { x: number; y: number },
): I | null {
  const wall = isWall(defs, item.k);
  if (at) {
    const next = wall ? onWall(plan, item, at.x, at.y) : { ...item, x: Math.round(at.x), y: Math.round(at.y) };
    return fits(plan, next, defs) ? next : null;
  }
  if (wall) return firstOnWall(plan, item, defs);
  const free = firstFree(plan, item.w, item.h, defs);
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
  at?: { x: number; y: number },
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
 * The piece with its top left corner at (x, y) cm. A free piece is kept in the room; a wall piece goes to the nearest
 * wall. No snapping here (`snapTo` does it for the pointer), so a 1 cm step of the keyboard stays.
 */
export function moveItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  x: number,
  y: number,
  defs: readonly PieceDef[],
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  const next = isWall(defs, item.k) ? onWall(plan, item, x, y) : clampIn(plan, { ...item, x, y });
  if (next.x === item.x && next.y === item.y && next.r === item.r) return plan;
  return checked(plan, next, defs);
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
  const wall = (item.r ?? 0) as Turn;
  const next = atWall(plan, item, wall, (wall % 180 === 0 ? item.x : item.y) + step);
  return next.x === item.x && next.y === item.y ? plan : checked(plan, next, defs);
}

/** 90 degrees clockwise. A wall piece goes to the next wall, at the same distance from its start when it fits. */
export function turnItem<I extends PlanItem>(plan: Plan<I>, id: string, defs: readonly PieceDef[]): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  if (!isWall(defs, item.k)) return checked(plan, turned(item, plan), defs);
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

/** One more like `id`: next to it (right, below, left, above), else at the first free place. */
export function copyItem<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  defs: readonly PieceDef[],
  make: MakeItem<I>,
): PlanEdit<I> {
  const item = find(plan, id);
  if (!item) return { error: GONE };
  const made = make({ ...item });
  const near = (['right', 'down', 'left', 'up'] as const)
    .map((dir) => beside(made, dir, 1, 0))
    .find((c) => fits(plan, c, defs) && (!isWall(defs, c.k) || onSameWall(plan, c)));
  const placed = near ?? placeNew(plan, made, defs);
  return placed ? push(plan, placed) : { error: FULL };
}

// A wall piece beside another must still touch its wall.
function onSameWall(plan: Plan, c: PlanItem): boolean {
  const moved = atWall(plan, c, (c.r ?? 0) as Turn, (c.r ?? 0) % 180 === 0 ? c.x : c.y);
  return moved.x === c.x && moved.y === c.y;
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
  let next = plan;
  let placed = 0;
  for (let at = 1; at <= n; at++) {
    const spot = beside(item, dir, at, Math.max(0, Math.round(gap)));
    const wall = isWall(defs, item.k);
    if (!inside(next, spot) || (wall && !onSameWall(next, spot))) break;
    const copy = { ...make({ ...item }), x: spot.x, y: spot.y };
    if (!freeAt(next, copy, defs)) break;
    next = push(next, copy);
    placed = at;
  }
  return placed ? { plan: next, placed } : { error: FULL };
}

/**
 * New size of a piece. `length` is along the piece as it was with no turn (for a wall piece: along the wall), `width`
 * across it. The top left corner stays unless the piece would leave the room.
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
  const a = Math.round(length);
  const b = Math.round(width);
  if (!(a >= SIDE_MIN && b >= 1)) return { error: 'Πολύ μικρό.' };
  const across = (item.r ?? 0) % 180 === 0;
  const sized = { ...item, w: across ? a : b, h: across ? b : a };
  if (sized.w > plan.w || sized.h > plan.h) return { error: FULL };
  const wall = isWall(defs, item.k);
  const next = wall ? atWall(plan, sized, (item.r ?? 0) as Turn, across ? item.x : item.y) : clampIn(plan, sized);
  return checked(plan, next, defs);
}

/** The plan without the piece. */
export function dropItem<I extends PlanItem>(plan: Plan<I>, id: string): PlanEdit<I> {
  return find(plan, id) ? { ...plan, items: plan.items.filter((o) => o.id !== id) } : { error: GONE };
}

/** New inner size of the room. Wall pieces stay on their wall; refused when a piece would not be inside. */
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
    isWall(defs, i.k) ? atWall(size, i, (i.r ?? 0) as Turn, (i.r ?? 0) % 180 === 0 ? i.x : i.y) : i,
  );
  const next = { ...plan, ...size, items };
  if (items.some((i) => !inside(next, i))) return { error: 'Κάτι θα έμενε έξω. Μετακίνησέ το πρώτα.' };
  if (items.some((i) => isWall(defs, i.k) && blockerOf(next, i, defs)))
    return { error: 'Η πόρτα ή το παράθυρο θα έπεφτε πάνω σε άλλο.' };
  return next;
}
