// The shapes of the commands of the κατόψεις of the weapons room, part of the `Command` union in types.ts.
//
// Purpose: `WeaponPlanCmd` = `saveWeaponPlan` and `deleteWeaponPlan`.
// Does NOT: contain logic (handlers/weaponPlans.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/weapon-plan.test.ts.
import type { WeaponPlan } from '../model/weaponPlan';

/** `saveWeaponPlan`: add or replace a κάτοψη by id. `deleteWeaponPlan`: take it out. No weapon changes. */
export type WeaponPlanCmd = { t: 'saveWeaponPlan'; plan: WeaponPlan } | { t: 'deleteWeaponPlan'; id: string };
