// The warning «Χωρίς αριθμό όπλου σε ένοπλη υπηρεσία» (Michael 6/12: warning only, the fill stays as it is).
//
// Purpose: `noWeaponWarn` = a soldier with no weapon number in an armed seat, when the unit uses weapon numbers.
// Does NOT: stop or change a fill, a seat or an Excel / Word output; it is text for the screen and the fill result.
// Owner layer: core/duty (no fs, no Electron, no React).
// Why: the fill, the seats (Θέσεις) and the calendar warnings show the same sentence from one place.
// Covering test: test/weapon-warn.test.ts.
import type { Post } from '../model/duty';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { armModeOf } from '../weapons/armed';
import { allBlocks } from './capability';
import { personMap } from './indexes';

/** The text shown for a soldier with no weapon number in an armed seat. */
export const NO_WEAPON_TXT = 'Χωρίς αριθμό όπλου σε ένοπλη υπηρεσία';

const usesIdx = new WeakMap<Person[], boolean>();

/** True when at least one soldier in strength has a weapon number: only then the unit uses numbers. Cached per list. */
function usesWeaponNumbers(people: Person[]): boolean {
  let u = usesIdx.get(people);
  if (u === undefined) {
    u = people.some((p) => p.active && !!p.weapon?.trim());
    usesIdx.set(people, u);
  }
  return u;
}

/**
 * Warning for a soldier in an armed seat (not a seat marked `unarmed`, not Λ/Υ-Δ/Υ, not a duty with one weapon of the
 * post) when his `Person.weapon` is empty. Silent when nobody in strength has a number.
 * @returns the text, or `null` when there is nothing to say
 * @decision Michael 6/12: warning only.
 * @see test/weapon-warn.test.ts
 */
export function noWeaponWarn(s: AppState, pid: number, post?: Post | null): string | null {
  if (!post || !post.armed || post.kind === 'ly') return null;
  const p = personMap(s.people).get(pid);
  if (!p || p.weapon?.trim() || !usesWeaponNumbers(s.people)) return null;
  const b = allBlocks(s.settings).find((x) => x.id === post.block);
  return armModeOf(b) === 'post' ? null : NO_WEAPON_TXT;
}
