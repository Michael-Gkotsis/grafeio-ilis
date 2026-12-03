// Handlers: «Διαγραφή…» of a soldier or a cadre member.
//
// Purpose: the handlers of `deleteCadre` and `deletePerson`.
// Does NOT: decide what stays and what goes (core/people/personDelete.ts does, the dialog shows the same counts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: ported from main #429 (@decision Michael 1/12): a member or soldier with duties can be deleted; duties up to
//   today keep his name, his number is never given again. Held items or a vehicle he drives still block the delete.
// Covering tests: test/person-delete.test.ts, test/cadre-duty.test.ts, test/epop.test.ts,
//   test/elegxos-2611-p2-mitroo.test.ts.
import { HK } from '../../model/unit';
import { dropPerson } from '../../people/personDelete';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';

/** Handler of the command `deleteCadre`. */
export function handleDeleteCadre(s: AppState, c: CommandOf<'deleteCadre'>, ctx: Ctx): Result {
  const r = dropPerson(s, { cid: c.id }, ctx.today);
  if (r.impact.blocked) throw new Error(r.impact.name + ': ' + r.impact.blocked);
  return {
    state: r.state,
    text: 'Διαγράφηκε το στέλεχος ' + r.impact.name,
    files: [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'],
  };
}

/** Handler of the command `deletePerson`. */
export function handleDeletePerson(s: AppState, c: CommandOf<'deletePerson'>, ctx: Ctx): Result {
  const r = dropPerson(s, { pid: c.pid }, ctx.today);
  if (r.impact.blocked) throw new Error(r.impact.name + ': ' + r.impact.blocked);
  return {
    state: r.state,
    text: 'Διαγράφηκε ο ' + r.impact.name + ' (όχι «εκτός δύναμης»)',
    files: [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'],
  };
}
