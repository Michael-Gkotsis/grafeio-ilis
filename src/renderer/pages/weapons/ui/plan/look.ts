// How the drawing tool draws each kind of piece of a weapons room.
//
// Purpose: `LOOK`: the racks are drawn by the page (`own`), the rest by the tool.
// Does NOT: draw.
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import { isRack, WEAPON_PIECES } from '../../../../../core/armory/pieces';
import type { PlanLook } from '../../../../shared/ui/plan';

/** Kind → look. */
export const LOOK: Record<string, PlanLook> = {
  door: 'door',
  win: 'win',
  cage: 'area',
  ...Object.fromEntries(WEAPON_PIECES.filter((d) => isRack(d.k)).map((d) => [d.k, 'own'] as const)),
};
