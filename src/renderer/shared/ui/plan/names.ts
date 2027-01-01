// What a piece is called: on the side panel and for assistive tech.
//
// Purpose: `pieceName` (the page's name, else its label or list name and number) and `piecePlace` (where it is, in
//   words).
// Does NOT: write on the drawing (the page's `renderItem`).
// Owner layer: renderer/shared/ui (pure). Covering test: test/plan-editor.test.ts.
import { hostOf, isPart, isWall } from '../../../../core/plan/geometry';
import type { PieceDef, Plan, PlanItem } from '../../../../core/plan/types';
import { metres } from './metres';

/** «Κουκέτα (2) 3», «Τραπέζι». */
export const pieceName = (defs: readonly PieceDef[], item: PlanItem): string =>
  [item.label || defs.find((d) => d.k === item.k)?.name || item.k, item.no].filter(Boolean).join(' ');

const WALLS = { 0: 'πάνω', 90: 'δεξιός', 180: 'κάτω', 270: 'αριστερός' };

/**
 * «0,10 μ από αριστερά, 2,60 μ από πάνω»; for a door or window: its wall and the distance along it. With `plan`, a door
 * or window of an inner wall says so.
 */
export function piecePlace(defs: readonly PieceDef[], item: PlanItem, plan?: Plan): string {
  const left = `${metres(item.x)} από αριστερά`;
  const top = `${metres(item.y)} από πάνω`;
  if (!isWall(defs, item.k)) return `${left}, ${top}`;
  const parts = plan?.items.filter((i) => isPart(defs, i.k)) ?? [];
  if (plan && hostOf(plan, item, parts)) return `εσωτερικός τοίχος, ${left}, ${top}`;
  const wall = item.r ?? 0;
  return `${WALLS[wall]} τοίχος, ${wall % 180 === 0 ? left : top}`;
}
