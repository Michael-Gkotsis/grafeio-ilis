// Weapons: many new weapon numbers in one table (PR 2.22, P-050, P-253 b).
//
// Purpose: `entryPlan` turns the rows of the table «Νέα όπλα» (soldier, number, optional rack and seat) and ONE type for
//   all into the `setWeapons` changes, and says which rows cannot be saved (`problems`).
// Does NOT: write anything (the command `setWeapons` does, one undo), draw the table, or change a number that is already
//   written on a soldier (the table is for soldiers who have none).
// Owner layer: core/weapons (no fs, no Electron, no React).
// Why: one weapon for one soldier took three presses in two screens (number, type, rack); 53 numbers took 159 presses.
// Covering test: test/pr222-weapons.test.ts.
import type { WeaponChange } from '../commands/types';
import type { Person } from '../model/person';
import { normPos, normRack, normWeapon, weaponKey } from './weaponKeys';

/** One line of the table: a soldier and the texts typed for him (empty = not filled in). */
export interface EntryRow {
  pid: number;
  no: string;
  rack?: string;
  wpos?: string;
}

/** The changes to write and the lines that stop the save. */
export interface EntryPlan {
  changes: WeaponChange[];
  /** One Greek sentence for each number that cannot go in (same number twice, or already on another soldier). */
  problems: string[];
}

const nameOf = (p: Person | undefined) => (p ? p.last + ' ' + p.first : '');

/**
 * The plan of the table. Lines with an empty number are ignored. A number is refused when it is typed on two lines or when
 * another soldier (also one out of the strength: he did not hand it in) already has it. `type` is written on every line.
 */
export function entryPlan(rows: EntryRow[], type: string, people: Person[]): EntryPlan {
  const byId = new Map(people.map((p) => [p.id, p]));
  const filled = rows.filter((r) => weaponKey(r.no));
  const typed = new Map<string, number>();
  for (const r of filled) typed.set(weaponKey(r.no), (typed.get(weaponKey(r.no)) || 0) + 1);
  const holder = new Map<string, Person>();
  for (const p of people) if (weaponKey(p.weapon)) holder.set(weaponKey(p.weapon), p);
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const r of filled) {
    const k = weaponKey(r.no);
    if (seen.has(k)) continue;
    const other = holder.get(k);
    if ((typed.get(k) || 0) > 1) {
      seen.add(k);
      problems.push('Ο αριθμός ' + normWeapon(r.no) + ' είναι γραμμένος δύο φορές στον πίνακα.');
    } else if (other && other.id !== r.pid) {
      seen.add(k);
      problems.push('Το όπλο ' + normWeapon(r.no) + ' το έχει ήδη ο ' + nameOf(other) + '.');
    }
  }
  const changes = filled
    .filter((r) => byId.has(r.pid))
    .map((r): WeaponChange => {
      const c: WeaponChange = { pid: r.pid, weapon: normWeapon(r.no) };
      if (type.trim()) c.wtype = type.trim();
      if (normRack(r.rack)) c.rack = normRack(r.rack);
      if (normPos(r.wpos)) c.wpos = normPos(r.wpos);
      return c;
    });
  return { changes, problems };
}
