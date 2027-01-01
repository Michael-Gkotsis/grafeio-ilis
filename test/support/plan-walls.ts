// Shared parts of the tests of inner walls and areas: a list of pieces, a room and the rules a plan must keep.
//
// Covering for: src/core/plan/.
import * as edit from '../../src/core/plan/edit';
import { clash, holds, inside, isOuter, isPart, isWall } from '../../src/core/plan/geometry';
import type { PieceDef, Plan, PlanItem } from '../../src/core/plan/types';

export const defs: PieceDef[] = [
  { k: 'bed', name: 'Κρεβάτι', w: 200, h: 90 },
  { k: 'rack', name: 'Οπλοβαστός', w: 150, h: 30 },
  { k: 'door', name: 'Πόρτα', w: 100, h: 10, wall: true },
  { k: 'win', name: 'Παράθυρο', w: 120, h: 10, wall: true },
  { k: 'part', name: 'Τοίχος', w: 200, h: 10, part: true },
  { k: 'cage', name: 'Κλωβός', w: 300, h: 200, area: true },
];
let seq = 0;
export const make: edit.MakeItem<PlanItem> = (i) => ({ ...i, id: 'n' + ++seq });
export const room = (...items: PlanItem[]): Plan => ({ id: 'r', name: '', w: 860, h: 610, items });
export const wall = (id: string, x: number, y: number, w = 300): PlanItem => ({ id, k: 'part', x, y, w, h: 10 });
export const door = (id: string, x: number, y: number, r?: 180): PlanItem => ({
  id,
  k: 'door',
  x,
  y,
  w: 100,
  h: 10,
  ...(r && { r }),
});
export const ok = <T extends object>(r: T | edit.PlanError): T => {
  if (edit.isPlanError(r)) throw new Error(r.error);
  return r;
};
export const by = (plan: Plan, id: string) => plan.items.find((i) => i.id === id)!;
export const spot = (plan: Plan, id: string) => {
  const { x, y, w, h, r } = by(plan, id);
  return [x, y, w, h, r ?? 0];
};

/** Everything that may never happen: outside the room, a forbidden overlap, a door or window on no wall. */
export function broken(plan: Plan): string[] {
  const parts = plan.items.filter((i) => isPart(defs, i.k));
  return plan.items.flatMap((i, n) => [
    ...(inside(plan, i) ? [] : [`${i.id} outside`]),
    ...plan.items
      .slice(n + 1)
      .filter((o) => clash(defs, i, o))
      .map((o) => `${i.k} ${i.id} on ${o.k} ${o.id}`),
    ...(!isWall(defs, i.k) || isOuter(plan, i) || parts.some((p) => holds(p, i)) ? [] : [`${i.id} on no wall`]),
    ...(plan.items.filter((o) => o.id === i.id).length === 1 ? [] : [`repeated ${i.id}`]),
  ]);
}
