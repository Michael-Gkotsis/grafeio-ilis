// The composer «Συνδυασμός» of a person cell on the screen «Χάρτης…» (PC.2, mockup C4).
//
// Purpose: `ComboField` = the parts in order (▲ ▼ ×, «+ Στοιχείο»), «Μορφή» (the ready forms of Έντυπα with the text each one
//   makes for the example person, and «Δική σου μορφή…»), «Εμφάνιση» of the first name (whole / initial) and the sample line
//   for today.
// Does NOT: hold the combination (the caller does) or make the cell (model/combo.ts `comboSlot`).
// Owner layer: renderer/features/cell-map.
// Why: the same composer serves a seat, a cadre duty and a name list. «Έντονα γράμματα» (PG.2) is a field of the combination
//   (`bold`): the export changes only the bold of that cell's font.
// Covering test: test/pc2-screen.test.ts.
import { isPlacePart } from '../../../../core/excel-in/cellMapBeds';
import { partName } from '../../../../core/excel-in/cellMapCombo';
import { isOwnPart } from '../../../../core/excel-in/cellMap';
import type { ComboPart } from '../../../../core/excel-in/cellMap';
import type { Cadre } from '../../../../core/model/cadreRecord';
import type { OwnField } from '../../../../core/model/ownField';
import type { Person } from '../../../../core/model/person';
import { fieldsFor } from '../../../../core/people/ownFields';
import { useStore } from '../../../shared/model';
import { Button, Segmented, Select, Switch, type ValueEvent } from '../../../shared/ui';
import {
  addPart,
  dropPart,
  fmtChoices,
  freeParts,
  isOwnFmt,
  movePart,
  partRows,
  sampleParts,
  sampleText,
  withFmt,
  type Combo,
} from '../model/combo';

const OWN = '__own';

/** Props of `ComboField`. */
export interface ComboFieldProps {
  combo: Combo;
  onChange: (combo: Combo) => void;
  /** The person the sample uses (a cadre member has no room, father, ΑΣΜ or Σ.Ι.: its parts are empty). */
  person?: Person | Cadre;
  /** Every own field of the office (the hidden ones only name the parts a cell already has). */
  fields?: OwnField[];
  /** «Σήμερα, Τρι 15/12». */
  dayLabel: string;
  /** The parts a cadre member cannot give are not offered. */
  cadre?: boolean;
}

const CADRE_NO: ComboPart[] = ['room', 'father', 'asm', 'si'];

/** The own fields offered for the kind of person of the cell. */
const offered = ({ fields, cadre }: Pick<ComboFieldProps, 'fields' | 'cadre'>): OwnField[] =>
  fieldsFor({ ownFields: fields }, cadre ? 'c' : 'p');

/** The options of «+ Στοιχείο»: the fixed parts, then the group «Δικά μου πεδία». */
function freeOptions(free: ComboPart[], fields?: OwnField[]) {
  const option = (part: ComboPart) => (
    <option key={part} value={part}>
      {partName(part, fields)}
    </option>
  );
  const own = free.filter(isOwnPart);
  return [
    ...free.filter((part) => !isOwnPart(part)).map(option),
    own.length > 0 && (
      <optgroup key="own" label="Δικά μου πεδία">
        {own.map(option)}
      </optgroup>
    ),
  ];
}

/** The parts in order, each with ▲ ▼ × and the list «+ Στοιχείο». */
function PartRows({
  combo,
  onChange,
  cadre,
  fields,
}: Pick<ComboFieldProps, 'combo' | 'onChange' | 'cadre' | 'fields'>) {
  const places = !!useStore().state.roomPlans?.length;
  const free = freeParts(combo, offered({ fields, cadre })).filter(
    (part) => (!cadre || !CADRE_NO.includes(part)) && (places || !isPlacePart(part)),
  );
  const last = combo.parts.length - 1;
  return (
    <>
      <ol className="cmap__parts">
        {partRows(combo, fields).map((row, i) => (
          <li key={row.part} className="cmap__partrow">
            <span className="cmap__partname">{row.text}</span>
            <Button
              size="sm"
              variant="ghost"
              aria-label={'Πάνω: ' + partName(row.part, fields)}
              onClick={() => onChange(movePart(combo, i, -1))}
              disabled={i === 0}
            >
              ▲
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={'Κάτω: ' + partName(row.part, fields)}
              onClick={() => onChange(movePart(combo, i, 1))}
              disabled={i === last}
            >
              ▼
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={'Βγάλε: ' + partName(row.part, fields)}
              onClick={() => onChange(dropPart(combo, i))}
              disabled={last < 1}
            >
              ×
            </Button>
          </li>
        ))}
      </ol>
      {free.length > 0 && (
        <Select
          className="ui-input"
          aria-label="Πρόσθεσε στοιχείο"
          value=""
          onChange={(e: ValueEvent) => e.target.value && onChange(addPart(combo, e.target.value as ComboPart))}
        >
          <option value="">+ Στοιχείο</option>
          {freeOptions(free, fields)}
        </Select>
      )}
    </>
  );
}

/** «Μορφή»: the ready forms with the text each makes for the sample person, and an own form. */
function FmtPick({
  combo,
  onChange,
  person,
  fields,
  cadre,
}: Pick<ComboFieldProps, 'combo' | 'onChange' | 'person' | 'fields' | 'cadre'>) {
  const { state } = useStore();
  const own = isOwnFmt(combo);
  const first = fmtChoices(combo, {})[0].fmt;
  return (
    <div className="field">
      <label className="field__label" htmlFor="cm-fmt">
        Μορφή
      </label>
      <Select
        id="cm-fmt"
        className="ui-input"
        value={own ? OWN : (combo.fmt ?? first)}
        onChange={(e: ValueEvent) =>
          onChange(withFmt(combo, e.target.value === OWN ? (combo.fmt ?? first) + ' ' : e.target.value))
        }
      >
        {fmtChoices(combo, sampleParts(person, offered({ fields, cadre }), state)).map((choice) => (
          <option key={choice.fmt} value={choice.fmt}>
            {choice.fmt + (choice.text ? '  →  ' + choice.text.toUpperCase() : '')}
          </option>
        ))}
        <option value={OWN}>Δική σου μορφή…</option>
      </Select>
      {own && (
        <input
          className="ui-input"
          aria-label="Δική σου μορφή"
          placeholder="π.χ. {3} {4} - {1} ({2})"
          value={combo.fmt}
          onChange={(e) => onChange(withFmt(combo, e.target.value))}
        />
      )}
    </div>
  );
}

/** The composer. */
export function ComboField({ combo, onChange, person, dayLabel, cadre, fields }: ComboFieldProps) {
  const { state } = useStore();
  return (
    <div className="cmap__combo">
      <PartRows combo={combo} onChange={onChange} cadre={cadre} fields={fields} />
      <FmtPick combo={combo} onChange={onChange} person={person} fields={fields} cadre={cadre} />
      {combo.parts.includes('first') && (
        <Segmented
          small
          label="Εμφάνιση του ονόματος"
          value={combo.init ? 'init' : 'full'}
          onChange={(v) => onChange({ ...combo, init: v === 'init' })}
          items={[
            { value: 'full', label: 'Όνομα: Ολόκληρο' },
            { value: 'init', label: 'Μόνο το αρχικό (Α.)' },
          ]}
        />
      )}
      <Switch
        checked={combo.bold === true}
        onChange={(bold) => onChange({ ...combo, bold })}
        label="Έντονα γράμματα"
        tip="Το κελί γράφει με έντονα γράμματα. Αλλάζει μόνο η γραφή του κελιού, όλα τα άλλα μένουν όπως τα έχει το έντυπο."
      >
        Έντονα γράμματα
      </Switch>
      <p className="tm__help">
        Στο Excel όλα γράφονται με κεφαλαία. Αν ένα στοιχείο λείπει, φεύγουν οι άδειες παρενθέσεις.
        <br />
        {dayLabel}: <b>{sampleText(combo, person, offered({ fields, cadre }), state) || '(κενό)'}</b>
      </p>
    </div>
  );
}
