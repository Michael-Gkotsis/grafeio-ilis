// The remarks of a weapons row about armed duties and a weapon out without a number.
//
// Purpose: `dutyNotes` (armed without a weapon, a weapon out without a number, holding a post weapon) and the `WeaponNote`
//   type of one remark.
// Does NOT: render anything, touch React or read the store; the other remarks (number, seat) are in view.ts.
// Owner layer: renderer/pages/weapons. Why: moved out of view.ts (it is at the file limit) when #361 added a text.
// Covering test: test/weapons-screen-notes.test.ts, test/weapons-page-view.test.ts.
import { rkShort } from '../../../entities/person';
import { armWhen, hmOf } from '../../../../shared/armed';
import type { Person } from '../../../../shared/domain';
import { isOut, moveOutTxt, weaponKey, type WeaponInfo } from '../../../../shared/weapons';

/** One remark of a row: tone of the badge, its text and the tooltip. */
export interface WeaponNote {
  tone: string;
  text: string;
  tip: string;
}

/**
 * Remarks about armed duties: armed without a weapon (also before the number starts), a weapon out without a number
 * (the number was erased after the weapon went out: «Έξοδος χωρίς όπλο», it used to break the screen, 18/11), and holding a
 * post weapon.
 */
export function dutyNotes(p: Person, info: WeaponInfo, pm: Map<number, Person>): WeaponNote[] {
  const items: WeaponNote[] = [];
  // Armed duty without a weapon, also before the number starts, so there is time to hand one out (Michael, 24/10).
  const soon = info.arm.next.get(p.id);
  const armed = info.out.get(p.id) || info.away.get(p.id) || (soon ? soon.label + ' ' + armWhen(soon) : '');
  const mv = info.moves.get(p.id);
  if (!weaponKey(p.weapon) && p.active && (isOut(info, p.id) || soon))
    items.push(
      armed || !mv
        ? { tone: 'bad', text: 'Ένοπλη χωρίς όπλο', tip: 'Ένοπλη υπηρεσία (' + (armed || '—') + ') χωρίς αριθμό όπλου' }
        : {
            tone: 'bad',
            text: 'Έξοδος χωρίς όπλο',
            tip: 'Έξοδος όπλου (' + moveOutTxt(mv) + ') χωρίς αριθμό όπλου: γράψε τον αριθμό ή κάνε είσοδο',
          },
    );
  const hold = info.arm.holding.get(p.id);
  if (hold) {
    const owner = pm.get(hold.owner);
    items.push({
      tone: 'info',
      text: 'Κρατά όπλο θέσης',
      tip:
        'Κρατά το όπλο της θέσης (' +
        hold.label +
        ') του ' +
        (owner ? rkShort(owner) : '—') +
        ' ως τις ' +
        hmOf(hold.in),
    });
  }
  return items;
}
