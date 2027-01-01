// The desk of this PC and the names of the desks, for the own fields.
//
// Purpose: `useDeskNames` (names = null with no desks: nothing says «το αλλάζει το …»).
// Does NOT: decide who may change a field (`canEdit`).
// Owner layer: renderer/entities/own-field. Why: the card, the windows and the new-person forms ask the same thing.
// Covering test: test/levels-own-fields-ui.test.ts.
import { desksOf, hasDesks, selfDesk } from '../../../../core/org/desks';
import { useOrg } from '../../../shared/model';

/** The desk of this PC and the names of the desks. */
export function useDeskNames(): { desk: string; names: Record<string, string> | null } {
  const { org } = useOrg();
  if (!org || !hasDesks(org)) return { desk: org ? selfDesk(org) : 'main', names: null };
  return { desk: selfDesk(org), names: Object.fromEntries(desksOf(org).map((d) => [d.id, d.name])) };
}
