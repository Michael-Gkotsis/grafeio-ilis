// What the window needs from the page, and where it opens.
//
// Purpose: `DrawRoom` = the SVG text of a room for a box in points (the page draws it); `PrintStart`.
// Does NOT: hold code.
// Owner layer: renderer/features/armory-print. Covering test: test/armory-print-window.test.ts.
import type { WeaponWhat } from '../../../../core/armory/paper';
import type { WeaponPlan } from '../../../../core/model/weaponPlan';

export type DrawRoom = (plan: WeaponPlan, box: { w: number; h: number }) => string;

/** What the window opens on: one room or one rack. */
export interface PrintStart {
  what: WeaponWhat;
  /** A room id, or a `rackId`. */
  key: string;
}
