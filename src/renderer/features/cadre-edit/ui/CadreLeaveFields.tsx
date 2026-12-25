// The leave parts of the «Κατάσταση» dialog, under the note field.
//
// Purpose: `CadreLeaveFields` = the hint of the μετάθεσης leave, «Μέρες που δεν χρεώνονται» and which year pays the
//   days.
// Does NOT: compute them (model/useCadreLeaveDraft.ts) or block anything.
// Owner layer: renderer/features/cadre-edit.
// @decision Michael 23/12 (ΦΕΚ proposals 15 and 8 for στελέχη).
// Covering test: test/cadre-leave-rules-ui.test.ts.
import { MOVE_SAME_GARRISON_DAYS } from '../../../../core/cadre/leaveRules';
import { FreeDaysField } from '../../../entities/leave-limit';
import type { useCadreLeaveDraft } from '../model/useCadreLeaveDraft';

/** Props of `CadreLeaveFields`. */
export interface CadreLeaveFieldsProps {
  leave: ReturnType<typeof useCadreLeaveDraft>;
}

export function CadreLeaveFields({ leave }: CadreLeaveFieldsProps) {
  return (
    <>
      {leave.moveHint && (
        <div className="field__help">{MOVE_SAME_GARRISON_DAYS} μέρες αν η νέα μονάδα είναι στην ίδια φρουρά.</div>
      )}
      {leave.field && <FreeDaysField id="ca-free" {...leave.field} />}
      {leave.paid && <div className="field__help">{leave.paid}</div>}
    </>
  );
}
