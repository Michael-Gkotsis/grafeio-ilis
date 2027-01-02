// Lines of a plan (fence, road, patrol route): pieces with points.
//
// Purpose: `pointsOf`, `midsOf`, `boxOf`, `withPoints` and the actions `movePoint`, `addPoint`, `dropPoint`,
//   `setClosed`. Each action returns a new plan, the same plan when nothing changes, or `{ error }`.
// Does NOT: move or copy a whole line (edit.ts `moveItem`, `copyItem`) or draw.
// Owner layer: core/plan (pure).
// Why: one rule keeps a line right: its box `x`, `y`, `w`, `h` is the tight box of its points, `pts` count from (x, y),
//   every point an action sets is inside the plan and on the 10 cm grid.
// Covering test: test/plan-lines.test.ts (examples and a seeded random run).
import type { PlanEdit } from './edit';
import { SNAP } from './geometry';
import type { Plan, PlanItem } from './types';

/** At most this many points on one line. */
export const POINTS_MAX = 200;

/** A place on the plan (cm), or from the corner of a line. */
export type Point = [number, number];

const GONE = 'Δεν υπάρχει πια.';

/** The tight box of points; all 0 for none. */
export function boxOf(pts: readonly Point[]): { x: number; y: number; w: number; h: number } {
  if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** The points of a line as places on the plan. None for a piece that is no line. */
export const pointsOf = (item: PlanItem): Point[] => (item.pts ?? []).map(([x, y]) => [item.x + x, item.y + y]);

/** The line with these places as its points: its box and `pts` follow. */
export function withPoints<I extends PlanItem>(item: I, points: readonly Point[]): I {
  const box = boxOf(points);
  return { ...item, ...box, pts: points.map(([x, y]): Point => [x - box.x, y - box.y]) };
}

/** The middle of every side, side `i` from point `i`; a closed line has the closing side too. */
export function midsOf(item: PlanItem): Point[] {
  const pts = pointsOf(item);
  const sides = item.closed ? pts.length : pts.length - 1;
  return Array.from({ length: Math.max(0, sides) }, (_, i): Point => {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  });
}

// A value on the grid and inside the plan.
const onGrid = (v: number, max: number) =>
  Math.max(0, Math.min(Math.round(v / SNAP) * SNAP, Math.floor(max / SNAP) * SNAP));

const lineOf = <I extends PlanItem>(plan: Plan<I>, id: string): I | undefined =>
  plan.items.find((o) => o.id === id && !!o.pts);

const put = <I extends PlanItem>(plan: Plan<I>, item: I): Plan<I> => ({
  ...plan,
  items: plan.items.map((o) => (o.id === item.id ? item : o)),
});

/** Point `i` of the line to (x, y). */
export function movePoint<I extends PlanItem>(plan: Plan<I>, id: string, i: number, x: number, y: number): Plan<I> {
  const item = lineOf(plan, id);
  if (!item) return plan;
  const points = pointsOf(item);
  if (!points[i]) return plan;
  const next: Point = [onGrid(x, plan.w), onGrid(y, plan.h)];
  if (next[0] === points[i][0] && next[1] === points[i][1]) return plan;
  return put(
    plan,
    withPoints(
      item,
      points.map((p, at) => (at === i ? next : p)),
    ),
  );
}

/** A new point at (x, y) on side `side` (between point `side` and the next one). */
export function addPoint<I extends PlanItem>(
  plan: Plan<I>,
  id: string,
  side: number,
  x: number,
  y: number,
): PlanEdit<I> {
  const item = lineOf(plan, id);
  if (!item) return { error: GONE };
  if (side < 0 || side >= midsOf(item).length) return plan;
  const points = pointsOf(item);
  if (points.length >= POINTS_MAX) return { error: `Ως ${POINTS_MAX} σημεία σε μια γραμμή.` };
  points.splice(side + 1, 0, [onGrid(x, plan.w), onGrid(y, plan.h)]);
  return put(plan, withPoints(item, points));
}

/** The line without point `i`. Refused under 2 points, or under 3 for a closed line. */
export function dropPoint<I extends PlanItem>(plan: Plan<I>, id: string, i: number): PlanEdit<I> {
  const item = lineOf(plan, id);
  if (!item) return { error: GONE };
  const points = pointsOf(item);
  if (!points[i]) return plan;
  const least = item.closed ? 3 : 2;
  if (points.length <= least) return { error: `Η γραμμή θέλει τουλάχιστον ${least} σημεία.` };
  return put(
    plan,
    withPoints(
      item,
      points.filter((_, at) => at !== i),
    ),
  );
}

/** Closes or opens the line. Closing needs 3 points. */
export function setClosed<I extends PlanItem>(plan: Plan<I>, id: string, on: boolean): PlanEdit<I> {
  const item = lineOf(plan, id);
  if (!item) return { error: GONE };
  if (!!item.closed === on) return plan;
  if (on && (item.pts?.length ?? 0) < 3) return { error: 'Η κλειστή γραμμή θέλει τουλάχιστον 3 σημεία.' };
  // why: an open line has no `closed`, so a stored plan has one way to say it
  const { closed: _old, ...rest } = item;
  return put(plan, (on ? { ...rest, closed: true } : rest) as I);
}
