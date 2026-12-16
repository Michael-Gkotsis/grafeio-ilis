// «Τι γράφει από το άτομο» of a person cell on the screen «Χάρτης…»: one part, or a combination (PC.2).
//
// Purpose: `PartField` = the switch «Ένα στοιχείο / Συνδυασμός»; «Ένα στοιχείο» is the select of the parts of the person
//   (the same as before), «Συνδυασμός» is the composer (ui/ComboField.tsx).
// Does NOT: hold the answer (usePanel / ListForm do) or make the cell.
// Owner layer: renderer/features/cell-map.
// Why: a seat, a cadre duty and a name list ask the same question, so they share this field. `whoSpec` stays a ready choice
//   of «Ένα στοιχείο».
// Covering test: test/pc2-screen.test.ts, test/cell-map-screen.test.ts.
import { dm, dow, type ISODate } from '../../../../core/lib/dates';
import type { Person } from '../../../../core/model/person';
import { useStore } from '../../../shared/model';
import { Segmented, Select, type ValueEvent } from '../../../shared/ui';
import { START_COMBO, samplePerson, type Combo } from '../model/combo';
import { ComboField } from './ComboField';

/** Props of `PartField`. */
export interface PartFieldProps {
  id: string;
  /** The parts of «Ένα στοιχείο»: value and Greek name. */
  options: readonly { value: string; label: string }[];
  part: string;
  onPart: (part: string) => void;
  combo: Combo | null;
  onCombo: (combo: Combo | null) => void;
  date: ISODate;
  /** The seat whose person the sample shows; without it the first soldier. */
  seat?: string;
  /** A cadre duty: the parts a cadre member does not have are not offered. */
  cadre?: boolean;
}

/** The sample line starts «Σήμερα, Τρι 15/12». */
export const dayLabel = (date: ISODate): string => 'Σήμερα, ' + dow(date) + ' ' + dm(date);

/** The field. */
export function PartField({ id, options, part, onPart, combo, onCombo, date, seat, cadre }: PartFieldProps) {
  const { state } = useStore();
  const person: Person | undefined = samplePerson(state, date, seat);
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        Τι γράφει από το άτομο
      </label>
      <Segmented
        small
        label="Ένα στοιχείο ή συνδυασμός"
        value={combo ? 'combo' : 'one'}
        onChange={(v) => onCombo(v === 'combo' ? START_COMBO : null)}
        items={[
          { value: 'one', label: 'Ένα στοιχείο' },
          { value: 'combo', label: 'Συνδυασμός' },
        ]}
      />
      {combo ? (
        <ComboField combo={combo} onChange={onCombo} person={person} dayLabel={dayLabel(date)} cadre={cadre} />
      ) : (
        <Select id={id} className="ui-input" value={part} onChange={(e: ValueEvent) => onPart(e.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
