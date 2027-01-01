// The weapons of the room as the κάτοψη shows them.
//
// Purpose: `usePlanWeapons` = the weapon rows of the register with what each does now; `useArmory` = them in the places.
// Does NOT: draw or write.
// Owner layer: renderer/pages/weapons. Why: the same rows and the same «now» as «Μητρώο όπλων».
// Covering test: test/weapon-plan-screen.test.ts.
import { useMemo } from 'react';
import { armoryOf, planWeapons, type Armory, type PlanWeapon } from '../../../../../core/armory/places';
import { registry } from '../../../../../core/assets/assets';
import { nowReader } from '../../../../../core/assets/weaponNow';
import type { WeaponPlan } from '../../../../../core/model/weaponPlan';
import type { AppState } from '../../../../../core/model/state';
import type { WeaponInfo } from '../../../../../core/weapons/weaponInfo';

/** The weapons, each with its holder and what it does now. */
export function usePlanWeapons(state: AppState, info: WeaponInfo, day: string, hm: string): PlanWeapon[] {
  return useMemo(() => {
    const rows = registry(state, { day, hm });
    return planWeapons(state, rows, nowReader(state, info));
  }, [state.people, state.cadreList, state.assets, state.weaponLog, state.settings, info, day, hm]);
}

/** The places of `plans` with these weapons. */
export function useArmory(plans: WeaponPlan[], weapons: PlanWeapon[]): Armory {
  return useMemo(() => armoryOf(plans, weapons), [plans, weapons]);
}
