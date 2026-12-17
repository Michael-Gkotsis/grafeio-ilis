// Handler: the seats of the unit held by soldiers of this office (L4.4, Phase 4).
//
// Purpose: `handleTakeExt` runs `takeExt`: in `state.dutyLog` the entries of the office above (`x` = its id) in the days of the
//   answer are replaced by the new rows (`planExt`). One command = one undo.
// Does NOT: write in the unit's data, run inside an order or a proposal (both list `takeExt` as nested), import the duty or
//   analytics engine beyond what core/org/extSeats.ts needs, or judge desks (main never masks it: the higher office wins).
//   A refusal is a thrown Greek error; `NO_NEW_EXT` means nothing changed and main keeps it quiet.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: `dutyLog` already counts in rest, holidays, limits, fairness and «Ήδη …», so no new key is needed.
// Covering test: test/levels-ext-seats.test.ts.
import { NO_NEW_EXT, extText, planExt, readExt } from '../../org/extSeats';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/** Runs `takeExt`. */
export function handleTakeExt(s: AppState, c: CommandOf<'takeExt'>): Result {
  const ext = readExt(c.ext);
  if (!ext || !c.from) throw new Error('Οι υπηρεσίες από το γραφείο πάνω από εσένα δεν διαβάστηκαν.');
  const plan = planExt(s, c.from, ext.rows, ext.from, ext.to);
  if (plan.log === s.dutyLog) throw new Error(NO_NEW_EXT);
  return { state: { ...s, dutyLog: plan.log ?? {} }, text: extText(c.fromName || 'Μονάδα', plan), files: [] };
}
