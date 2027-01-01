// Loose pieces: pieces that may lie anywhere on the plan, over each other (a sketch).
//
// Purpose: `looseSpot` (where a new one goes), `looseCopyAt` (where a copy goes) and `drawOrder` (which is drawn first).
// Does NOT: change a plan (edit.ts), hold the rules of a loose piece (geometry.ts `clash`, `snapTo`, groups.ts
//   `contentOf`) or the points of a line (lines.ts).
// Owner layer: core/plan (pure).
// Why: loose pieces never clash, so "the first free place" means nothing: a new one goes near the middle, where the
//   user sees it, and not on a piece when that can be helped.
// Covering test: test/plan-lines.test.ts.
import { clampIn, inside, isArea, isLoose, overlaps, rectOf, SNAP } from './geometry';
import type { PieceDef, Plan, PlanItem } from './types';

// The step of the search for a clear place, how many rings it tries, and how far a copy is from its original (cm).
const STEP = 20;
const RINGS = 40;
const COPY_SHIFT = 20;

const toGrid = (v: number) => Math.round(v / SNAP) * SNAP;

// The places around (x, y), the nearest ring first.
const ring = (n: number): [number, number][] =>
  n === 0
    ? [[0, 0]]
    : Array.from({ length: 2 * n + 1 }, (_, i) => i - n).flatMap((i): [number, number][] => [
        [i, n],
        [i, -n],
        ...(Math.abs(i) < n
          ? ([
              [n, i],
              [-n, i],
            ] as [number, number][])
          : []),
      ]);

// why: the box of a line says nothing about where the line is (a fence is round everything), so a line blocks only the
// very same corner.
const taken = (plan: Plan, next: PlanItem): boolean =>
  plan.items.some(
    (o) => (o.x === next.x && o.y === next.y) || (!o.pts && !next.pts && overlaps(rectOf(o), rectOf(next))),
  );

/** A new loose piece near the middle of the plan, on a clear place when there is one. Null = bigger than the plan. */
export function looseSpot<I extends PlanItem>(plan: Plan<I>, item: I): I | null {
  const mid = clampIn(plan, { ...item, x: toGrid((plan.w - item.w) / 2), y: toGrid((plan.h - item.h) / 2) });
  if (!inside(plan, mid)) return null;
  for (let n = 0; n <= RINGS; n++) {
    for (const [dx, dy] of ring(n)) {
      const next = { ...mid, x: mid.x + dx * STEP, y: mid.y + dy * STEP };
      if (inside(plan, next) && !taken(plan, next)) return next;
    }
  }
  return mid;
}

/** The copy `made` a little below and right of `item`; above or left of it at the edge of the plan. */
export function looseCopyAt<I extends PlanItem>(plan: Plan<I>, item: PlanItem, made: I): I {
  const shift = (at: number, size: number, max: number) =>
    at + size + COPY_SHIFT <= max ? at + COPY_SHIFT : Math.max(0, at - COPY_SHIFT);
  return clampIn(plan, { ...made, x: shift(item.x, item.w, plan.w), y: shift(item.y, item.h, plan.h) });
}

/**
 * The pieces in the order they are drawn and reached by Tab: areas, then the other pieces as listed, then the loose
 * ones by their layer.
 */
export function drawOrder<I extends PlanItem>(items: readonly I[], defs: readonly PieceDef[]): I[] {
  const key = (i: I): [number, number] => {
    if (isLoose(defs, i.k)) return [1, defs.find((d) => d.k === i.k)?.layer ?? 0];
    return [isArea(defs, i.k) ? -1 : 0, 0];
  };
  return [...items].sort((a, b) => key(a)[0] - key(b)[0] || key(a)[1] - key(b)[1]);
}
