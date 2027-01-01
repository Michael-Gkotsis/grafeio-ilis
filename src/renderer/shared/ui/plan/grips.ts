// The handles of a selected piece of a sketch: which one an element is, and what pulling it does.
//
// Purpose: `Handle` = a point or a middle of a line, or a corner of a loose box; `handleOf` reads it from the element;
//   `applyHandle` is the ONE action of a handle at a place, for the drag, its preview and the keys.
// Does NOT: draw the handles (Handles.tsx) or keep which point is chosen (lineActions.ts).
// Owner layer: renderer/shared/ui (pure). Covering test: test/plan-sketch.test.ts.
import { resizeBox, type Corner } from '../../../../core/plan/box';
import type { PlanEdit } from '../../../../core/plan/edit';
import { addPoint, movePoint } from '../../../../core/plan/lines';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';

/** One handle. */
export type Handle = { t: 'point'; i: number } | { t: 'mid'; side: number } | { t: 'corner'; c: Corner };

/** The selector of all handles, and of one of them. */
export const HANDLES = '[data-plan-point], [data-plan-mid], [data-plan-corner]';

/** The handle that the element is (or is in), if it is one. */
export function handleOf(target: Element): Handle | null {
  const el = target.closest(HANDLES);
  if (!el) return null;
  const point = el.getAttribute('data-plan-point');
  if (point !== null) return { t: 'point', i: Number(point) };
  const side = el.getAttribute('data-plan-mid');
  if (side !== null) return { t: 'mid', side: Number(side) };
  return { t: 'corner', c: el.getAttribute('data-plan-corner') as Corner };
}

/** The plan with the handle of piece `id` at (x, y) cm. A middle makes a new point there. */
export function applyHandle<I extends PlanItem>(
  plan: Plan<I>,
  defs: readonly PieceDef[],
  id: string,
  handle: Handle,
  x: number,
  y: number,
): PlanEdit<I> {
  if (handle.t === 'point') return movePoint(plan, id, handle.i, x, y);
  if (handle.t === 'mid') return addPoint(plan, id, handle.side, x, y);
  return resizeBox(plan, defs, id, handle.c, x, y);
}
