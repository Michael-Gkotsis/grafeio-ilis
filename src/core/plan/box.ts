// The corners of a loose box piece: drag one, the opposite corner stays.
//
// Purpose: `resizeBox` = the new size of a loose piece that is no line.
// Does NOT: resize other pieces (edit.ts `resizeItem`) or lines (lines.ts).
// Owner layer: core/plan (pure). Why: a sketch has no size fields; its pieces are sized by their corners.
// Covering test: test/plan-lines.test.ts.
import type { PlanEdit } from './edit';
import { isLoose, SNAP } from './geometry';
import type { PieceDef, Plan, PlanItem } from './types';

/** A corner of the box as it lies on the plan (after the turn): north west is top left. */
export type Corner = 'nw' | 'ne' | 'se' | 'sw';

// One side: `at` is the dragged edge, `fixed` the other one; on the grid, in the plan, at least SNAP long.
function side(at: number, fixed: number, low: boolean, max: number): [number, number] {
  const snapped = Math.round(at / SNAP) * SNAP;
  if (low) {
    const from = Math.max(0, Math.min(snapped, fixed - SNAP));
    return [from, fixed - from];
  }
  const to = Math.min(Math.floor(max / SNAP) * SNAP, Math.max(snapped, fixed + SNAP));
  return [fixed, to - fixed];
}

/**
 * The corner `corner` of the loose piece `id` to (x, y) cm. `w` and `h` are the sizes on the plan, so a turned piece
 * needs nothing special. The same plan when nothing changes or the piece has no corners.
 */
export function resizeBox<I extends PlanItem>(
  plan: Plan<I>,
  defs: readonly PieceDef[],
  id: string,
  corner: Corner,
  x: number,
  y: number,
): PlanEdit<I> {
  const item = plan.items.find((o) => o.id === id);
  if (!item || item.pts || !isLoose(defs, item.k)) return plan;
  const west = corner === 'nw' || corner === 'sw';
  const north = corner === 'nw' || corner === 'ne';
  const [left, w] = side(x, west ? item.x + item.w : item.x, west, plan.w);
  const [top, h] = side(y, north ? item.y + item.h : item.y, north, plan.h);
  if (left === item.x && top === item.y && w === item.w && h === item.h) return plan;
  return { ...plan, items: plan.items.map((o) => (o.id === id ? { ...o, x: left, y: top, w, h } : o)) };
}
