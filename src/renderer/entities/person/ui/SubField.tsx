// The «Λόχος / Ίλη» field (unit mode) of the soldier form and of the quick add.
// Purpose: `SubField`, a dropdown of the «Λόχοι / Ίλες» list of the settings; empty is allowed, and a value outside the
//   list stays selectable. With an empty list it shows a link to the list in the settings.
// Does NOT: save anything; the form that holds it does.
// Owner layer: renderer/entities/person. Why: two features (person edit, quick add) use it, and features do not import
//   each other.
// Covering test: test/unit-moves.test.ts.
import { itemKey, listOf } from '../../../../shared/ranks';
import { tipProps, type TipId } from '../../../shared/lib/fieldTips';
import { useStore } from '../../../shared/model';
import { GoLink, Select, type ValueEvent } from '../../../shared/ui';

/** Props of `SubField`. */
export interface SubFieldProps {
  id: string;
  /** The sub-unit name, or empty. */
  value: string | undefined;
  /** Gets the chosen name, or '' for none. */
  onChange: (value: string) => void;
  label?: string;
  /** PE.5: the id of a tip in shared/lib/fieldTips.ts. */
  tip?: TipId;
}

/**
 * Dropdown of the sub-units (λόχοι / ίλες) of the unit mode.
 * @decision Michael 13/11: the list lives in Ρυθμίσεις › Λίστες; an empty list links there.
 */
export function SubField({ id, value, onChange, label = 'Λόχος / Ίλη', tip }: SubFieldProps) {
  const { state } = useStore();
  const names = listOf(state.settings.lists, 'subUnits');
  const opts = value && !names.some((n) => itemKey(n) === itemKey(value)) ? [...names, value] : names;
  const settingsLink = (
    <GoLink view="templates" params={{ tab: 'lists', list: 'subUnits' }}>
      Ρυθμίσεις › Λίστες
    </GoLink>
  );
  return (
    <div className="field">
      <label className="field__label" htmlFor={id} {...tipProps(tip)}>
        {label}
      </label>
      {opts.length ? (
        <Select id={id} className="ui-input" value={value || ''} onChange={(e: ValueEvent) => onChange(e.target.value)}>
          <option value="">—</option>
          {opts.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </Select>
      ) : (
        <span className="field__help">Η λίστα είναι κενή. Φτιάξ' την στις {settingsLink}</span>
      )}
    </div>
  );
}
