// The places of one office's weapons room as counts only.
//
// Purpose: `placesGearOf` = rooms, places, weapons, out, free places and weapons with no place, on a day and hour.
// Does NOT: keep a weapon or a plan (a joined state has neither) or write anything.
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: a higher office sees totals; they are made as the office's own «Κάτοψη» makes them (registry, nowReader,
//   weaponInfo, planWeapons, armoryOf), so a number equals the number on that page.
// Covering test: test/weapon-plan-levels.test.ts.
import { registry } from '../assets/assets';
import { nowReader } from '../assets/weaponNow';
import type { ISODate } from '../lib/dates';
import type { PlacesGear } from '../model/gear';
import type { AppState } from '../model/state';
import { weaponInfo } from '../weapons/weaponInfo';
import { armoryOf, planWeapons } from './places';

/** An office with no plan: `rooms`, `places` and `free` are 0 and `loose` is all its weapons. */
export function placesGearOf(state: AppState, day: ISODate, hm: string): PlacesGear {
  const plans = state.weaponPlans ?? [];
  const now = nowReader(state, weaponInfo(state, day, hm));
  const weapons = planWeapons(state, registry(state, { day, hm }), now);
  const armory = armoryOf(plans, weapons);
  const sum = (k: 'places' | 'free') => armory.racks.reduce((n, r) => n + r[k], 0);
  return {
    rooms: plans.length,
    places: sum('places'),
    weapons: armory.all,
    out: weapons.filter((w) => w.out).length,
    free: sum('free'),
    loose: armory.noPlace.length + armory.off.length,
  };
}
