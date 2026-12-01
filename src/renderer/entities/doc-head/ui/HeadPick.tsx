// The «Επικεφαλίδα: X ★» picker shown when a document is made.
// Purpose: `HeadPick` lets the user choose another designed header for this one export; `HEAD_PICK_HINT` is its help text.
// Does NOT: remember the choice (`useHeadPick` does) or define which headers a form may use (Ρυθμίσεις › Επικεφαλίδες εγγράφων).
// Owner layer: renderer/entities/doc-head. Why: the export buttons, the signatures dialog, the day forms and the report
//   table all show the same picker, and widgets, features and pages cannot import each other.
// Covering test: test/head-pick.test.ts.
import { headName, headPickOf, headPickShown, type HeadUse } from '../../../../shared/docHead';
import type { SigForm } from '../../../../shared/sigs';
import { useStore } from '../../../shared/model';
import { Select } from '../../../shared/ui';

/** The help text of the picker. */
export const HEAD_PICK_HINT =
  'Αλλάζει μόνο για αυτή τη φορά. Η αρχική (★) ορίζεται στις Ρυθμίσεις › Επικεφαλίδες εγγράφων.';

/** Props of `HeadPick`. `value`: this time's choice (undefined = the default header). */
export interface HeadPickProps {
  form: SigForm;
  /** The name of an own report («Έντυπα»), whose allowed headers are its own. */
  own?: string;
  value?: string;
  /** Gets undefined when the default header is picked again. */
  onChange: (v: string | undefined) => void;
  hint?: boolean;
  id?: string;
  /** A class for a box around the picker; the box exists only while the picker is shown. */
  box?: string;
}

/**
 * The picker. Shows nothing when the form has fewer than two headers to choose from.
 * @decision Michael 13/11: the choice is for this one export only; the ★ header is set in the settings.
 */
export function HeadPick({ form, own, value, onChange, hint = false, id = 'headpick', box }: HeadPickProps) {
  const { state } = useStore();
  const st = state.settings;
  const use: HeadUse = headPickOf(st, form, own);
  if (!headPickShown(use)) return null;
  const cur = value && use.on.includes(value) ? value : use.def;
  const pick = (
    <span className="headpick" data-tip={HEAD_PICK_HINT}>
      <label className="headpick__l" htmlFor={id}>
        Επικεφαλίδα:
      </label>
      <Select
        id={id}
        className="ui-select"
        value={cur}
        onChange={(e: { target: { value: string } }) =>
          onChange(e.target.value === use.def ? undefined : e.target.value)
        }
      >
        {use.on.map((x) => (
          <option key={x} value={x}>
            {headName(st, x)}
            {x === use.def ? ' ★' : ''}
          </option>
        ))}
      </Select>
      {hint && <small className="headpick__h">{HEAD_PICK_HINT}</small>}
    </span>
  );
  return box ? <div className={box}>{pick}</div> : pick;
}
