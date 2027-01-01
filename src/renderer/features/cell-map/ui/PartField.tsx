// «Τι γράφει από το άτομο» of a person cell on the screen «Χάρτης…»: one part, an own field, or a combination (PC.2).
//
// Purpose: `PartField` = the switch «Ένα στοιχείο / Συνδυασμός»; «Ένα στοιχείο» is the select of the parts of the person
//   with the group «Δικά μου πεδία» (stage 3c), «Συνδυασμός» is the composer (ui/ComboField.tsx). An own field alone is
//   kept as a combination of one part, so an older version does not use the map.
// Does NOT: hold the answer (usePanel / ListForm do) or make the cell.
// Owner layer: renderer/features/cell-map.
// Why: a seat, a cadre duty and a name list ask the same question, so they share this field. `whoSpec` stays a ready choice
//   of «Ένα στοιχείο».
// Covering test: test/pc2-screen.test.ts, test/cell-map-screen.test.ts, test/of-s3c-map.test.ts.
import { useState } from 'react';
import { isOwnPart } from '../../../../core/excel-in/cellMap';
import { partName } from '../../../../core/excel-in/cellMapCombo';
import { ownPart } from '../../../../core/excel-in/cellMapOwn';
import { cadreOn } from '../../../../core/excel-in/cellMapSources';
import { dm, dow, type ISODate } from '../../../../core/lib/dates';
import type { OwnField } from '../../../../core/model/ownField';
import type { Person } from '../../../../core/model/person';
import { fieldsFor } from '../../../../core/people/ownFields';
import { useStore } from '../../../shared/model';
import { Segmented, Select, type ValueEvent } from '../../../shared/ui';
import { START_COMBO, samplePerson, sampleText, type Combo } from '../model/combo';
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
  /** The cadre duty of the cell: its member of the day gives the sample of an own field. */
  cadreSvc?: string;
}

/** The sample line starts «Σήμερα, Τρι 15/12». */
export const dayLabel = (date: ISODate): string => 'Σήμερα, ' + dow(date) + ' ' + dm(date);

/** The own field when the combination is just it: «Ένα στοιχείο» shows it as chosen. */
const aloneOwn = (combo: Combo | null) =>
  combo && combo.parts.length === 1 && isOwnPart(combo.parts[0]) && !combo.fmt && !combo.init && !combo.bold
    ? combo.parts[0]
    : null;

/** The select of «Ένα στοιχείο»: the parts of the person, then «Δικά μου πεδία». */
function OneSelect({
  id,
  options,
  value,
  onChange,
  own,
  all,
}: Pick<PartFieldProps, 'id' | 'options'> & {
  value: string;
  onChange: (value: string) => void;
  own: OwnField[];
  all?: OwnField[];
}) {
  const ids: string[] = own.map(ownPart);
  // the cell may hold a field that is hidden now: it still shows by its name
  const gone = isOwnPart(value) && !ids.includes(value) ? value : null;
  return (
    <Select id={id} className="ui-input" value={value} onChange={(e: ValueEvent) => onChange(e.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
      {(own.length > 0 || gone) && (
        <optgroup label="Δικά μου πεδία">
          {[...own.map(ownPart), ...(gone ? [gone] : [])].map((part) => (
            <option key={part} value={part}>
              {partName(part, all)}
            </option>
          ))}
        </optgroup>
      )}
    </Select>
  );
}

/** The field. */
export function PartField({ id, options, part, onPart, combo, onCombo, date, seat, cadre, cadreSvc }: PartFieldProps) {
  const { state } = useStore();
  const person: Person | undefined = samplePerson(state, date, seat);
  const own = fieldsFor(state, cadre ? 'c' : 'p');
  // «Συνδυασμός» stays open while the user takes parts out, also down to one own field
  const [composing, setComposing] = useState(false);
  const alone = composing ? null : aloneOwn(combo);
  const inComposer = !!combo && !alone;
  // an own field of a cadre cell is shown with the member of the day, else the first of the cadre
  const usesOwn = !!combo?.parts.some(isOwnPart);
  const member = cadre ? ((cadreSvc && cadreOn(state, date, cadreSvc)) || state.cadreList?.[0]) : undefined;
  const who = cadre && usesOwn ? member : person;
  const pick = (value: string) => {
    if (isOwnPart(value)) return onCombo({ parts: [value], init: false });
    onCombo(null);
    onPart(value);
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        Τι γράφει από το άτομο
      </label>
      <Segmented
        small
        label="Ένα στοιχείο ή συνδυασμός"
        value={inComposer ? 'combo' : 'one'}
        onChange={(v) => {
          setComposing(v === 'combo');
          onCombo(v === 'combo' ? START_COMBO : null);
        }}
        items={[
          { value: 'one', label: 'Ένα στοιχείο' },
          { value: 'combo', label: 'Συνδυασμός' },
        ]}
      />
      {inComposer ? (
        <ComboField
          combo={combo!}
          onChange={(next) => {
            setComposing(true);
            onCombo(next);
          }}
          person={who}
          fields={state.ownFields}
          dayLabel={dayLabel(date)}
          cadre={cadre}
        />
      ) : (
        <OneSelect id={id} options={options} value={alone || part} onChange={pick} own={own} all={state.ownFields} />
      )}
      {alone && (
        <p className="tm__help">
          {dayLabel(date)}: <b>{sampleText(combo!, who, own) || '(κενό)'}</b>
        </p>
      )}
    </div>
  );
}
