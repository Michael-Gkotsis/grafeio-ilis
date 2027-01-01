// The stored κάτοψη of a weapons room: a floor plan whose racks say which places they hold.
//
// Purpose: `RackItem`, `WeaponPlan` (kv «weaponPlans»).
// Does NOT: hold weapons: a place is never stored with a weapon; it comes from the rack letter and the place number of
//   the weapon (`rack` + `wpos` of Person, Cadre and Asset).
// Owner layer: core/model (types only). Why: additive data; an older version does not read the key.
// Covering test: test/weapon-plan.test.ts.
import type { Plan, PlanItem } from '../plan/types';

/** A piece of a weapons room. The rack fields are only on a piece that has places. */
export interface RackItem extends PlanItem {
  /** The letter of the rack, as weapons write it («Α»). */
  rack?: string;
  /** Sides with places (a double rack has 2). Missing = 1. */
  sides?: 1 | 2;
  /** Places on each side, 1..100. */
  per?: number;
  /** The number of the first place, 1..999. Missing = 1. */
  from?: number;
}

/** One weapons room. `name` is needed (the user picks a room by it). */
export interface WeaponPlan extends Plan<RackItem> {}
