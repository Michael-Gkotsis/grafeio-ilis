// The name of a rack, as the screen and the papers say it.
//
// Purpose: `rackName` («Διπλός Γ»).
// Does NOT: write capitals (the papers do) or name a place (seatTxt of core/weapons).
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: the κάτοψη, the window «Εκτύπωση» and the two papers must call a rack the same.
// Covering test: test/weapon-paper.test.ts.
import type { RackItem } from '../model/weaponPlan';
import { WEAPON_PIECES } from './pieces';

// short names for the table of the room: «Διπλός Γ», «Πιστόλια Π»
const SHORT = new Map([
  ['stand', 'Οπλοβαστός'],
  ['stand2', 'Διπλός'],
  ['mg', 'Πολυβόλα'],
  ['pistol', 'Πιστόλια'],
  ['shelf', 'Ράφι'],
  ['crate', 'Κιβώτιο'],
]);

/** «Οπλοβαστός Α». A piece with no places has its list name. */
export function rackName(item: RackItem): string {
  const word = SHORT.get(item.k) ?? WEAPON_PIECES.find((d) => d.k === item.k)?.name.replace(/…$/, '') ?? item.k;
  return [word, item.rack].filter(Boolean).join(' ');
}
