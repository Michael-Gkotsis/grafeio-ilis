// The unit mode fields of the soldier form: ΕΣΣΟ, date in, «Ήρθε από», «Λόχος / Ίλη» and service time.
// Purpose: `UnitFields`, drawn by `PersonFields` only in unit mode.
// Does NOT: save anything or check the required fields (the dialog that holds the form does).
// Owner layer: renderer/features/person-edit. Why: a unit takes soldiers of many ΕΣΣΟ on any day; the date in goes to
//   the ΕΓΓΡΑΦΕΣ of the ΗΚΑΙ of that day.
// Covering test: test/unit-mode.test.ts.
import { type ChangeEvent, useMemo } from 'react';
import { addDays } from '../../../../shared/dates';
import type { Person } from '../../../../shared/domain';
import { essoChoices, essoMonthsOf } from '../../../../shared/mode';
import { HK } from '../../../../shared/unit';
import { SubField } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { ChoiceField, DateField, Select, type ValueEvent } from '../../../shared/ui';

/** Props of `UnitFields`. */
export interface UnitFieldsProps {
  x: Person;
  setX: (x: Person) => void;
  id: string;
}

/** ΕΣΣΟ, date in and «Ήρθε από». */
function arrivalRow({ x, setX, id }: UnitFieldsProps, choices: string[], today: string) {
  return (
    <div className="field-row">
      <ChoiceField
        id={id + '-essos'}
        label="ΕΣΣΟ *"
        value={x.essos || ''}
        options={choices}
        placeholder="π.χ. 2026 Γ΄"
        otherLabel="+ Άλλη ΕΣΣΟ…"
        otherHelp="Γράψε τη όπως τις άλλες, π.χ. 2025 Δ΄."
        onChange={(v: string) => setX({ ...x, essos: v })}
      />
      <div className="field">
        <label className="field__label" htmlFor={id + '-inon'}>
          Ημερομηνία εισαγωγής *
        </label>
        <DateField
          id={id + '-inon'}
          className="ui-input"
          max={addDays(today, 366)}
          value={x.inOn || ''}
          onChange={(e: ValueEvent) => e.target.value && setX({ ...x, inOn: e.target.value })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={id + '-came'}>
          Ήρθε από
        </label>
        <input
          id={id + '-came'}
          className="ui-input"
          placeholder="π.χ. ΚΕΝ ΑΥΛΩΝΑ"
          value={x.came || ''}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setX({ ...x, came: e.target.value })}
        />
      </div>
    </div>
  );
}

/** The unit mode block of the soldier form. */
export function UnitFields({ x, setX, id }: UnitFieldsProps) {
  const { state, today } = useStore();
  const choices = useMemo(
    () => essoChoices(state.people, today, essoMonthsOf(state.settings)),
    [state.people, today, state.settings.essoMonth],
  );
  return (
    <div className="field">
      {arrivalRow({ x, setX, id }, choices, today)}
      <div className="field-row">
        <SubField id={id + '-sub'} value={x.sub || ''} onChange={(v: string) => setX({ ...x, sub: v || undefined })} />
        <div className="field">
          <label className="field__label" htmlFor={id + '-serve'}>
            Θητεία
          </label>
          <Select
            id={id + '-serve'}
            className="ui-input"
            value={String(x.serve === 9 ? 9 : 12)}
            onChange={(e: ValueEvent) => setX({ ...x, serve: e.target.value === '9' ? 9 : undefined })}
          >
            <option value="12">12 μήνες</option>
            <option value="9">9 μήνες (Θράκη, νησιά, ΕΛΔΥΚ…)</option>
          </Select>
        </div>
        <div className="field" />
      </div>
      <span className="field__help">
        Ημερομηνία εισαγωγής: πότε ήρθε στη μονάδα (και παλιότερη, για όσους είναι ήδη εδώ). Μπαίνει στις ΕΓΓΡΑΦΕΣ της{' '}
        {HK()} εκείνης της μέρας. «Ήρθε από» προαιρετικό.
      </span>
    </div>
  );
}
