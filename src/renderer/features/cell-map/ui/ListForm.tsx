// «Άτομο λίστας» of the screen «Χάρτης…»: the cells take the people of a name list, one in each cell (step 5).
//
// Purpose: `ListForm` asks which list (Εξοδούχοι, Παραμένοντες, a state, a room) and which column of it the selected
//   cells write, and makes the list cells (core `listSlots`: the cells go on after the ones the list has already).
// Does NOT: change the draft: it calls `apply` with the cells it made. It keeps only its own two choices.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#601, src/renderer/screens/cellMapLists.ts `ListForm`). The first choice is the list the cell
//   has already, else the list the user put last (he usually puts its next column).
// Covering test: test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import { useState } from 'react';
import type { ListPart, MapSlot } from '../../../../core/excel-in/cellMap';
import { PART_LABEL, listSlots } from '../../../../core/excel-in/cellMapEdit';
import { listLabel } from '../../../../core/excel-in/cellMapLists';
import { STATE_TARGETS } from '../../../../core/excel-in/listSvc';
import { today, type ISODate } from '../../../../core/lib/dates';
import { Button, Select, type ValueEvent } from '../../../shared/ui';
import { comboOfSlot, comboSlot, type Combo } from '../model/combo';
import { partsOf, type ListGroups } from '../model/lists';
import { PartField } from './PartField';

/** Props of `ListForm`. */
export interface ListFormProps {
  /** The cells of the draft as the sheet on the screen sees them. */
  slots: MapSlot[];
  /** The selected cells, in the order they take people. */
  refs: string[];
  /** What the first selected cell has already. */
  first?: MapSlot;
  groups: ListGroups;
  apply: (add: MapSlot[]) => void;
  /** The day of the sample line of a combination (default today). */
  date?: ISODate;
  /** The list proposed when the map has none yet (the Εξοδούχοι file: the Εξοδούχοι). */
  dflt?: string;
}

/** The list «Εξοδούχοι χωρίς ΔΝ» first (P-178). */
const exitFirst = <T extends { value: string }>(items: T[]): T[] => [
  ...items.filter((item) => item.value === 'out:EXIT'),
  ...items.filter((item) => item.value !== 'out:EXIT'),
];

const lastList = (slots: MapSlot[]) => [...slots].reverse().find((slot) => slot.t === 'list');

/** The form. */
export function ListForm({ slots, refs, first, groups, apply, date = today(), dflt }: ListFormProps) {
  const last = lastList(slots);
  // P-178: with a ΔΝ list on the sheet the first choice is «Εξοδούχοι χωρίς ΔΝ», so the ΔΝ are not written twice
  const hasDn = slots.some((slot) => slot.t === 'list' && slot.state === 'out:DN');
  const own = first?.t === 'list' ? first.state : null;
  const lastState = last?.t === 'list' ? last.state : undefined;
  const start =
    own ||
    (hasDn && (!lastState || lastState === 'out:OUT') ? 'out:EXIT' : lastState || dflt || STATE_TARGETS[0].value);
  const [state, setState] = useState<string>(start);
  const [part, setPart] = useState<ListPart>(first?.t === 'list' ? first.part : 'name');
  const [combo, setCombo] = useState<Combo | null>(comboOfSlot(first));
  const shown = groups
    .filter((group) => group.items.length)
    .map((group) => (hasDn ? { ...group, items: exitFirst(group.items) } : group));
  const known = shown.some((group) => group.items.some((item) => item.value === state));
  const pick = (value: string) => {
    setState(value);
    if (!partsOf(value).includes(part)) setPart('name');
  };
  return (
    <div className="cmap__form">
      <div className="field">
        <label className="field__label" htmlFor="cm-st">
          Λίστα
        </label>
        <Select id="cm-st" className="ui-input" value={state} onChange={(e: ValueEvent) => pick(e.target.value)}>
          {!known && <option value={state}>{listLabel(state)}</option>}
          {shown.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.items.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </div>
      <PartField
        id="cm-part2"
        options={partsOf(state).map((p) => ({ value: p, label: PART_LABEL[p] }))}
        part={part}
        onPart={(p) => setPart(p as ListPart)}
        combo={combo}
        onCombo={setCombo}
        date={date}
      />
      <p className="tm__help">
        Όσοι είναι σε αυτή τη λίστα τη μέρα του εντύπου μπαίνουν με τη σειρά, ένας σε κάθε κελί από πάνω προς τα κάτω.
        Για άλλη στήλη της ίδιας λίστας (βαθμός, θάλαμος, παρατηρήσεις…) διάλεξε τα κελιά της στις ίδιες γραμμές και
        βάλε τα με τον ίδιο τρόπο.
      </p>
      <div className="cmap__put">
        <Button onClick={() => apply(listSlots(slots, refs, state, part).map((cell) => comboSlot(cell, combo)))}>
          Βάλε {refs.length === 1 ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}
        </Button>
      </div>
    </div>
  );
}
