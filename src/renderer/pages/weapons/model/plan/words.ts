// The words of the κάτοψη of the weapons room.
//
// Purpose: the name of a rack («Διπλός Γ»), the spoken name of a place, and the counts lines.
// Does NOT: draw (ui/plan/).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import type { RackView, WeaponSlot, PlanWeapon } from '../../../../../core/armory/places';
import { seatTxt } from '../../../../../core/weapons/weaponKeys';

/** «Οπλοβαστός Α»: the papers say the same name. */
export { rackName } from '../../../../../core/armory/words';

/** «1 όπλο», «5 όπλα». */
export const weaponsWord = (n: number): string => `${n} ${n === 1 ? 'όπλο' : 'όπλα'}`;

/** «ΣΤΡ ΑΝΤΩΝΙΟΥ ΦΩΤΙΟΣ», or «αχρέωτο». */
export const holderWords = (w: PlanWeapon): string =>
  w.holder ? `${w.holder.rank} ${w.holder.name}`.trim() : w.other ? 'σε άλλη μονάδα ή πρόσωπο' : 'αχρέωτο';

/** The spoken name of a place: «Α 12, 110107, ΣΤΡ ΑΝΤΩΝΙΟΥ, εκτός: ΒΟΛΗ». */
export function slotLabel(letter: string, slot: WeaponSlot): string {
  const at = seatTxt(letter, slot.no);
  const w = slot.w;
  if (!w) return `${at}, κενή θέση`;
  const out = slot.state === 'out' ? `εκτός: ${w.why}` : '';
  const more = slot.more ? `και ${slot.more} ακόμα στην ίδια θέση` : '';
  return [at, w.weapon, holderWords(w), w.holder?.cid ? 'στέλεχος' : '', out, more].filter(Boolean).join(', ');
}

/** The short word of an exit reason for the narrow box of a place: «ΒΟΛΗ», «ΕΠΙΣΚ.». */
export function shortWhy(why: string): string {
  const word = why.split(/[:\s(]/)[0];
  return word.length > 6 ? word.slice(0, 5) + '.' : word;
}

/** «152 όπλα σε 165 θέσεις». */
export const roomLine = (racks: RackView[]): string => {
  const weapons = racks.reduce((n, r) => n + r.weapons, 0);
  const places = racks.reduce((n, r) => n + r.places, 0);
  return `${weaponsWord(weapons)} σε ${places} θέσεις`;
};
