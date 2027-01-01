// The drawing of the weapons room for the browser mode (`npm run ds:local`) and the benches.
//
// Purpose: `mockWeaponPlans` = the room the app would start from the racks of the sample. Made-up data only.
// Does NOT: read or write a database, and is never part of the real app.
// Owner layer: renderer/shared/api. Why: a file apart from mockApi.ts, which is over 400 lines and may only shrink.
// Covering test: test/weapon-plan-screen.test.ts.
import { starterPlan } from '../../../core/armory/starter';
import type { AppState } from '../../../core/model/state';
import type { WeaponPlan } from '../../../core/model/weaponPlan';
import { registry } from '../../../core/assets/assets';

/** One room with a rack for each rack letter of the sample. */
export function mockWeaponPlans(s: AppState): WeaponPlan[] {
  let n = 0;
  const seats = registry(s).map((r) => ({ rack: r.a.rack || '', wpos: r.a.wpos || '' }));
  return [starterPlan(seats, () => `armory-${++n}`)];
}
