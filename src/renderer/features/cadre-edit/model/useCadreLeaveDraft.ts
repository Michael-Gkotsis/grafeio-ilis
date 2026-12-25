// The leave parts of the «Κατάσταση» dialog: the days that are not charged and the warnings of the rules.
//
// Purpose: `useCadreLeaveDraft` holds the typed number of free days (a new leave proposes the non-working days at its
//   ends, a correction keeps its own), gives the notes of `cadreLeaveNotes` and says which year pays (`paid`).
// Does NOT: draw anything (ui/CadreLeaveFields.tsx) or write anything (model/useStatusSave.ts).
// Owner layer: renderer/features/cadre-edit. Why: StatusDialog is near its size limit.
// @decision Michael 23/12 (ΦΕΚ proposals 15 and 8 for στελέχη).
// Covering test: test/cadre-leave-rules-ui.test.ts.
import { useState } from 'react';
import { proposedCadreFree } from '../../../../core/cadre/leaveDays';
import { cadreLeaveNotes } from '../../../../core/cadre/leaveNotes';
import { leavePaidText } from '../../../../core/cadre/leavePaid';
import { cadreFreeAllowed, cadreRuleIdOf } from '../../../../core/cadre/leaveRules';
import { edgeDays } from '../../../../core/leaves/freeDays';
import type { Cadre, CadreAbs } from '../../../../core/model/cadreRecord';
import { useStore } from '../../../shared/model';
import type { StatusDraftRange } from './useStatusWarnings';

/**
 * @param c - the member
 * @param abs - the status being changed, or none for a new one
 * @param f - the draft
 * @param bad - the draft has «Έως» before «Από»
 */
export function useCadreLeaveDraft(c: Cadre, abs: CadreAbs | undefined, f: StatusDraftRange, bad: boolean) {
  const { state } = useStore();
  const settings = state.settings;
  const [typed, setTyped] = useState<string | null>(null);
  const shown = !bad && cadreFreeAllowed(settings, f.kind);
  const proposed = abs ? abs.free || 0 : proposedCadreFree(settings, f.kind, f.from, f.to);
  const value = typed ?? String(proposed || '');
  // a kind with no free days keeps what a record of the same kind had
  const free = shown ? Number(value) || 0 : abs?.kind === f.kind ? abs.free || 0 : 0;
  const notes = bad ? [] : cadreLeaveNotes(state, c.id, { id: abs?.id, ...f, free });
  return {
    free,
    notes,
    paid: bad ? null : leavePaidText(state, c.id, { id: abs?.id, ...f, free }),
    field: shown ? { value, edge: edgeDays(settings, f.from, f.to), onChange: setTyped } : null,
    moveHint: cadreRuleIdOf(f.kind, settings.lists) === 'move',
  };
}
