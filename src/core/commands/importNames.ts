// What the import window names: the men under «Νέοι», «Ξαναμπαίνουν», «Δεν είναι στο αρχείο», «Δεν ταιριάζουν».
//
// Purpose: `importNames` (the names and the seat counts of a roster import, for the preview) and `listNames` (up to 10
//   names, then «και N ακόμα»).
// Does NOT: change anything; it only runs `planImport` and counts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: P-244 / P-240: the window said «Όλοι βρέθηκαν στο αρχείο» and named nobody. The same plan the command uses gives the names.
// Covering test: test/pr12-import-never-deletes.test.ts.
import type { ISODate } from '../lib/dates';
import { fullName } from '../model/person';
import type { ImportRow } from '../model/importRow';
import type { AppState } from '../model/state';
import { nextPersonId } from '../people/personDelete';
import { planImport } from './importPlan';
import { seatsOf } from './leaveSeats';

/** The men and the seats of a roster import. `seats*`: seats that empty from today on. */
export interface ImportNames {
  newNames: string[];
  backNames: string[];
  /** Men of the app who are not in the file (they go out only when the box is ticked). */
  missingNames: string[];
  /** Men put out of the strength by the file itself (sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ): always. */
  outNames: string[];
  unmatched: string[];
  seatsOut: number;
  seatsMissing: number;
}

/** What the window names, from the plan with the box ticked (the text follows the tick in the window). */
export function importNames(s: AppState, rows: ImportRow[], source: string, today: ISODate): ImportNames {
  const plan = planImport(s, rows, source, true, nextPersonId(s));
  const names = (ids: number[]) => {
    const set = new Set(ids);
    return plan.people.filter((p) => set.has(p.id)).map(fullName);
  };
  return {
    newNames: plan.added.map(fullName),
    backNames: names(plan.back),
    missingNames: names(plan.outMissing),
    outNames: names(plan.outByFile),
    unmatched: plan.unmatched,
    seatsOut: seatsOf(s, new Set(plan.outByFile), today).length,
    seatsMissing: seatsOf(s, new Set(plan.outMissing), today).length,
  };
}

/** Up to `max` names joined with «, », then «και N ακόμα». */
export function listNames(names: string[], max = 10): string {
  const head = names.slice(0, max).join(', ');
  return names.length > max ? head + ' και ' + (names.length - max) + ' ακόμα' : head;
}
