// Which command gives a weapon its place on the κάτοψη.
//
// Purpose: `putCommand`: the main weapon of a soldier goes through `setWeapons`, as in the list; the weapon of a στέλεχος
//   and an unassigned one through `saveAsset`, as the card «Αλλαγή» of the register saves them.
// Does NOT: run the command, or change anything else of the weapon.
// Owner layer: renderer/pages/weapons (pure).
// @decision Michael 1/1/2027: «in the racks we can have weapons of stelexi and so on».
// Covering test: test/weapon-plan-screen.test.ts.
import type { PlanWeapon } from '../../../../../core/armory/places';
import type { Command } from '../../../../../core/commands/types';
import { registry } from '../../../../../core/assets/assets';
import type { AppState } from '../../../../../core/model/state';
import { weaponKey } from '../../../../../core/weapons/weaponKeys';

/** The command that puts `w` at a place of a rack (one undo); null when the register no longer has the weapon. */
export function putCommand(
  state: AppState,
  w: PlanWeapon,
  at: { rack: string; wpos: string },
  today: string,
): Command | null {
  const pid = w.holder?.cid ? undefined : w.holder?.pid;
  const man = pid === undefined ? undefined : state.people.find((p) => p.id === pid);
  if (man?.active && weaponKey(man.weapon) === weaponKey(w.weapon))
    return { t: 'setWeapons', changes: [{ pid: man.id, ...at }] };
  const row = registry(state).find((r) => r.key === w.assetKey);
  if (!row) return null;
  // a row that only the people list makes has no record yet: with no id the command makes one
  const { id: _id, ...data } = row.a;
  const asset = { ...data, ...at, ...(row.stored ? { id: row.key } : {}) };
  return { t: 'saveAsset', asset, date: today, syncPrimary: true };
}
