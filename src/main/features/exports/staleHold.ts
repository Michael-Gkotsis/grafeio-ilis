// The rule «a settings change does not write again a paper of today or of a past day».
//
// Purpose: `holdsBack` says whether a made form is kept as it is in a refresh that only the settings asked for;
//   `staleText` is the words the user reads on it.
// Does NOT: write, read or remember any file (outs.ts does).
// Owner layer: main (architecture), `features/exports`.
// Why: a paper of today was printed and signed; the map, the phase or a restore must not change it by itself
//   (Michael, plan sim-fixes-r3 2a, answer Q2; P-200, P-191). Papers of later days still follow.
// Covering test: test/forms-settings-only.test.ts.
import { dm, type ISODate } from '../../../shared/dates';

/**
 * True when the form made for `date` (its first day, ISODate) stays as it is: the refresh is `settingsOnly` and
 * the day is `today` or earlier. Later days are never held.
 */
export const holdsBack = (settingsOnly: boolean, date: ISODate, today: ISODate): boolean =>
  settingsOnly && date <= today;

/** The text on a held paper: «…της σήμερα» for today, «…της dd/mm/yyyy» for an earlier day. */
export const staleText = (date: ISODate, today: ISODate): string =>
  'Γράφτηκε με τις παλιές ρυθμίσεις. Δεν ξαναγράφτηκε μόνο του, γιατί είναι χαρτί ' +
  (date === today ? 'της σήμερα' : 'της ' + dm(date)) +
  '.';
