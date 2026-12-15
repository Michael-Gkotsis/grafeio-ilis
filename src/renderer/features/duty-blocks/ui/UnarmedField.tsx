// «Άοπλες θέσεις» of an armed service (main #431): one chip per seat; a pressed chip = an unarmed seat.
// Purpose: `UnarmedField`, under «Ένοπλη» in the service dialog (edit only, like main).
// Does NOT: save anything (the dialog sends `editBlock` with `unarmed`) or decide who enters (core/duty).
// Owner layer: renderer/features/duty-blocks. Why: BlockForm.tsx is near its size limit; new markup in BEM
//   (unarmed.css), chips with the shared `ui-chip` look.
// Covering test: test/unarmed-seats.test.ts (rules), test/duty-blocks-view.test.ts (toggle).
import type { BlockFormState } from '../model/useBlockForm';
import { tipProps } from '../../../shared/lib/fieldTips';
import { toggleUnarmed } from '../model/view';

/** Props of `UnarmedField`. */
export interface UnarmedFieldProps {
  form: BlockFormState;
}

/** The chips of the seats; shown only when editing an armed service. */
export function UnarmedField({ form }: UnarmedFieldProps) {
  const { b, f, set, shown } = form;
  if (!b || !f.armed) return null;
  return (
    <div className="field unarmed-field">
      <span className="field__label" {...tipProps('block.unarmed')}>
        Άοπλες θέσεις
      </span>
      <div className="unarmed-field__chips">
        {shown.map((x) => (
          <button
            key={x.k}
            type="button"
            className="ui-chip ui-chip--sm"
            aria-pressed={f.unarmed.includes(x.k)}
            onClick={() => set({ unarmed: toggleUnarmed(f.unarmed, x.k) })}
          >
            {x.short || x.label}
          </button>
        ))}
      </div>
      <span className="field__help">
        Άοπλη θέση μέσα σε ένοπλη υπηρεσία: μπαίνει όποιος επιτρέπεται σε άοπλη θέση (Σ.Ι., ΕΑ, ΕΟ) και δεν βγαίνει
        όπλο. Με «Αυστηρά Άοπλοι» μπαίνουν πρώτα οι άοπλοι. Οι υπηρεσίες που έχουν ήδη μπει μένουν· ισχύει από την
        επόμενη αυτόματη συμπλήρωση.
      </span>
    </div>
  );
}
