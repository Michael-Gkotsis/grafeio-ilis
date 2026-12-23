// The words of a change plan and of «Κατεύθυνση» while functions are closed («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `openPlanFiles` leaves out the rows of «Επηρεάζει» that belong to a closed function; `openDestNote` is the line
//   under «Κατεύθυνση» with no word about a closed ΗΚΑΙ.
// Does NOT: change the plan the app runs (the command does all of it) or any paper.
// Owner layer: renderer/entities/status. Why: «Δήλωση», «Ώρες…» and the request approval show the same list.
// Covering test: test/closed-cards.test.ts.
import { destNote } from '../../../../core/hkai/hkaiText';
import type { Settings } from '../../../../core/model/settings';
import { HK } from '../../../../core/model/unit';
import { fnShown, type Fn } from '../../../shared/lib/functions';

/** The function a row of the plan belongs to, by the name of its file (core/duty/planChange.ts). */
function fileFn(fn: string): Fn {
  if (fn === HK()) return 'hkai';
  if (fn === 'Εξοδούχοι') return 'outs';
  return fn.startsWith('Υπηρεσίες ') ? 'guard' : 'records.med';
}

/** The rows of the plan of open functions; the same list when everything is open. */
export const openPlanFiles = <F extends { fn: string }>(st: Pick<Settings, 'hide'>, files: F[]): F[] =>
  files.filter((f) => fnShown(st, fileFn(f.fn)));

/** The line under «Κατεύθυνση»: where the text is written. */
export function openDestNote(st: Settings, status: Parameters<typeof destNote>[0], dest: string): string {
  if (fnShown(st, 'hkai') || !dest.trim()) return destNote(status, dest, st.lists);
  return 'Φαίνεται στις Άδειες και στο Excel.';
}
