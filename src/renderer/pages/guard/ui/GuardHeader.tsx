// The header of the «Υπηρεσίες» screen: the title with the day.
// Purpose: `guardHeader`, a plain function called as `{guardHeader(G)}`.
// Does NOT: hold state (model/useGuard.ts) or hold buttons: the cycle and «Συμπλήρωσε τον μήνα…» are in `guardNote`,
//   autofill is in the banner `guardNext`, the rare controls are in `guardMore` (UX v2 step 2, plan section 11).
// Owner layer: renderer/pages/guard. Why: the header had 7 buttons before the first seat (finding F2).
// Covering test: test/screens-main.test.ts, test/ux-names.test.ts.
import { DOW_GEN, dm, parseD } from '../../../../shared/dates';
import { PageHeader } from '../../../shared/ui';
import type { Guard } from '../model/useGuard';

/** The header. */
export function guardHeader(G: Guard, cur: string) {
  const { date } = G;
  // why: «Στρατόπεδο» has its own day, so the title must not name the day of «Θέσεις»
  const day = cur === 'camp' ? '' : ' ' + DOW_GEN[parseD(date).getDay()] + ' ' + dm(date);
  return <PageHeader title={'Υπηρεσίες' + day} />;
}
