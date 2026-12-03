// The list «Τύποι όπλων» when a weapon type of the register is renamed.
//
// Purpose: `renameWeaponTypeList` gives the lists after the rename: the old type leaves the list, the new one enters.
// Does NOT: change the register, the people or the category (`renameAssetType` does).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/people and core/model.
// Why: ported from main (#401). Without it the old type comes back as an automatic category «wt:…» and stays in the
//   drop-downs of «Οπλισμός».
// Covering test: test/elegxos-2611-p2-mitroo.test.ts.
import type { UserLists } from '../../model/lists';
import { itemKey, itemName, LIST_BASE } from '../../people/ranks';

/**
 * The lists after the type `from` became `to`. A type that is in neither the base list nor the user's additions leaves
 * the lists as they are (same object).
 */
export function renameWeaponTypeList(lists: UserLists | undefined, from: string, to: string): UserLists | undefined {
  const u = lists?.weaponTypes || {};
  const add = u.add || [];
  const hide = u.hide || [];
  const fromKey = itemKey(from);
  const toKey = itemKey(to);
  const at = add.findIndex((y) => itemKey(y.name || '') === fromKey);
  const fromBase = LIST_BASE.weaponTypes.find((y) => itemKey(y) === fromKey);
  if (at < 0 && !fromBase) return lists;
  const toIsBase = LIST_BASE.weaponTypes.some((y) => itemKey(y) === toKey);
  let add2 = at >= 0 ? add.filter((_, j) => j !== at) : [...add];
  let hide2 = at >= 0 || hide.some((h) => itemKey(h) === fromKey) ? [...hide] : [...hide, fromBase!];
  if (toIsBase) hide2 = hide2.filter((h) => itemKey(h) !== toKey);
  else if (!add2.some((y) => itemKey(y.name || '') === toKey)) {
    const entry = { ...(at >= 0 ? add[at] : {}), name: itemName(to, 'weaponTypes') };
    add2 = at >= 0 ? [...add2.slice(0, at), entry, ...add2.slice(at)] : [...add2, entry];
  }
  return { ...lists, weaponTypes: { ...u, add: add2, hide: hide2 } };
}
