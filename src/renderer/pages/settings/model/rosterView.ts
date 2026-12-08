// The words of the roster import window that depend on the data and on the tick.
//
// Purpose: `missingText` (the text under the box «Όσοι δεν είναι στο αρχείο → εκτός δύναμης»), `nothingChanges` (the
//   button is closed), `seatsText` (how many seats empty) and `needsCheck` (the red «Δεν μοιάζει…» or a total that differs).
// Does NOT: draw anything or call main (ui/sections/RosterPreview.tsx, model/useRoster.ts).
// Owner layer: renderer/pages/settings; imports `core/commands` (the same `listNames` the tests use).
// Why: P-244: the window said «Όλοι βρέθηκαν στο αρχείο» while it deleted men, and the text did not follow the tick.
// Covering test: test/pr12-import-window.test.ts.
import type { ImportPreview } from '../../../../shared/api';
import { listNames } from '../../../../core/commands/importNames';

/** The text under the box. It follows the tick: the men stay, or they go out of the strength (nobody is deleted). */
export function missingText(pv: ImportPreview, deact: boolean): string {
  if (!pv.missing) return 'Όλοι της εφαρμογής βρέθηκαν στο αρχείο.';
  const who = pv.missing + ' άτομα της εφαρμογής δεν βρέθηκαν στο αρχείο: ' + listNames(pv.missingNames) + '. ';
  return deact
    ? who + 'Θα βγουν εκτός δύναμης (με σημείωση «Δεν είναι στο αρχείο»). Κανείς δεν σβήνεται.'
    : who + 'Μένουν σε δύναμη. Κανείς δεν σβήνεται.';
}

/** How many seats empty from today on (the men the file puts out, and with the tick the men who are not in it). */
export function seatsText(pv: ImportPreview, deact: boolean): string {
  const n = pv.seatsOut + (deact ? pv.seatsMissing : 0);
  return n ? n + (n === 1 ? ' θέση' : ' θέσεις') + ' υπηρεσίας από σήμερα θα αδειάσουν.' : '';
}

/** True when the import changes nothing: the button says «Δεν αλλάζει τίποτα» and is closed. */
export const nothingChanges = (pv: ImportPreview, deact: boolean): boolean =>
  !pv.added && !pv.changes.length && !pv.outNames.length && !(deact && pv.missing);

/** The red line or a total that differs asks for a second press («Το έλεγξα, συνέχισε»). */
export const needsCheck = (pv: ImportPreview): boolean =>
  !!pv.notRoster || (pv.declared != null && pv.declared !== pv.found) || pv.suspicious.length > 0;
