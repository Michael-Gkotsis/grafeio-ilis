// «Πότε ισχύει» of a service (Michael, 1/12; main #433): always, or from–to.
// Purpose: `WhenField`, under «Ενεργή» in the edit dialog of a service (edit only, like main).
// Does NOT: save anything (the dialog sends `editBlock` with `from`/`to`) or check overlaps with another version
//   (the command does: core/commands/blocks.ts `setBlockDates`).
// Owner layer: renderer/features/duty-blocks. Why: BlockForm.tsx is near its size limit; new markup in BEM (when.css),
//   with the shared `Segmented` and `DateField`.
// Covering test: test/service-dates.test.ts (rules), test/duty-blocks-view.test.ts (form and command).
import type { ISODate } from '../../../../shared/dates';
import { DateField, Segmented, type ValueEvent } from '../../../shared/ui';
import { tipProps } from '../../../shared/lib/fieldTips';
import type { BlockFormState } from '../model/useBlockForm';

/** Props of `WhenField`. */
export interface WhenFieldProps {
  form: BlockFormState;
  /** Prefix of the field ids (`eb` for an edit). */
  id: string;
}

/** «Πάντα» / «Από–έως» and the two days; shown only when editing a service. */
export function WhenField({ form, id }: WhenFieldProps) {
  const { b, f, set } = form;
  if (!b) return null;
  return (
    <div className="field when-field">
      <span className="field__label" {...tipProps('block.when')}>
        Πότε ισχύει
      </span>
      <Segmented
        label="Πότε ισχύει"
        value={f.when}
        onChange={(v: 'always' | 'dates') => set({ when: v })}
        items={[
          { value: 'always', label: 'Πάντα' },
          { value: 'dates', label: 'Από–έως' },
        ]}
      />
      {f.when === 'dates' && (
        <div className="when-field__days">
          <div className="field">
            <label className="field__label" htmlFor={id + '-vf'}>
              Από
            </label>
            <DateField
              id={id + '-vf'}
              className="ui-input"
              clearable={true}
              value={f.from}
              onChange={(e: ValueEvent) => set({ from: e.target.value || '' })}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={id + '-vt'}>
              Έως
            </label>
            <DateField
              id={id + '-vt'}
              className="ui-input"
              clearable={true}
              min={(f.from as ISODate) || undefined}
              value={f.to}
              onChange={(e: ValueEvent) => set({ to: e.target.value || '' })}
            />
          </div>
        </div>
      )}
      {f.when === 'dates' && (
        <span className="field__help">
          Έξω από αυτές τις μέρες η υπηρεσία δεν υπάρχει: δεν μπαίνει στις Θέσεις, στην αυτόματη συμπλήρωση και στη
          ΦΡΟΥΡΑ. Οι περασμένες μένουν στον Έλεγχο και στη δικαιοσύνη· όσες έχουν μπει για μέρες έξω από αυτές (από
          αύριο και μετά) βγαίνουν.
        </span>
      )}
    </div>
  );
}
