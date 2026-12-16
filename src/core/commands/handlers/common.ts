// Handler: `takeCommon` (L3.5b): the common holidays, lists and duty rules of the office above, merged into this office.
//
// Purpose: `handleCommon` merges the payload into `settings` (holidays, lists) and `rules`; one result, one undo.
// Does NOT: send anything, run only as a menu command (it rides inside an order, `takeOrders`) or touch rooms, signers or forms.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the merge rules are in core/org/common.ts (the company keeps its own, the higher office wins on the same key).
// Covering test: test/levels-common.test.ts.
import { commonApply, commonChanges, commonParts, PART_NAMES, type CommonPayload } from '../../org/common';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/** Handler of `takeCommon`. */
export function handleCommon(s: AppState, c: CommandOf<'takeCommon'>): Result {
  const { t: _t, fromName, ...payload } = c;
  const p: CommonPayload = payload;
  const parts = commonParts(p);
  if (!parts.length) throw new Error('Δεν ήρθαν κοινές ρυθμίσεις.');
  if (!commonChanges(s, p)) throw new Error('Οι κοινές ρυθμίσεις είναι ήδη ίδιες.');
  const next = commonApply(s, p);
  return {
    state: { ...s, settings: next.settings, rules: next.rules },
    text: `Κοινές ρυθμίσεις από ${fromName || 'το γραφείο από πάνω'}: ${parts.map((x) => PART_NAMES[x]).join(', ')}`,
    files: [],
  };
}
