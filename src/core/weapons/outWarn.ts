// The warning of a command that changes or takes the number (or type) of a weapon that is out.
//
// Purpose: `outNumberWarn` = the text added to the command («Το όπλο 1234 είναι εκτός από 03/01: …»).
// Does NOT: refuse the change or touch the move: the history and «Εκτός» keep the number that left.
// Owner layer: core/weapons (pure); called by `apply` (core/commands), so every way of changing a number is covered
//   (table, card, register, imports).
// Covering test: test/weapons-left-out.test.ts.
import { dm } from '../lib/dates';
import { cadreSeats } from '../duty/indexes';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { normWeapon, weaponKey } from './weaponKeys';
import { openMoves } from './weaponInfo';

const holders = (s: AppState): Map<number, Person> => new Map([...s.people, ...cadreSeats(s)].map((p) => [p.id, p]));

/** One sentence for each open move whose weapon is no longer what the holder's card says; `''` when none. */
export function outNumberWarn(prev: AppState, next: AppState): string {
  if (prev.people === next.people && prev.cadreList === next.cadreList) return '';
  const open = openMoves(next.weaponLog);
  if (!open.size) return '';
  const before = holders(prev);
  const after = holders(next);
  return [...open.values()]
    .flatMap((m) => {
      const a = before.get(m.pid);
      const b = after.get(m.pid);
      if (!a || !b || weaponKey(a.weapon) !== weaponKey(m.weapon)) return [];
      if (weaponKey(b.weapon) === weaponKey(a.weapon) && (a.wtype || '') === (b.wtype || '')) return [];
      return [
        `Το όπλο ${normWeapon(m.weapon)} είναι εκτός από ${dm(m.outDay)}: ` +
          'μένει στα «Εκτός» με αυτόν τον αριθμό ως την «Είσοδο».',
      ];
    })
    .join(' ');
}
