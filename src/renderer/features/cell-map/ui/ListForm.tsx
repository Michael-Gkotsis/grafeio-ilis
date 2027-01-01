// «Άτομο λίστας» of the screen «Χάρτης…»: the cells take the people of a name list, one in each cell (step 5).
//
// Purpose: `ListForm` asks which list (Εξοδούχοι, Παραμένοντες, one or MANY states (PC.3: `StatesField`), a room) and which
//   column of it the selected cells write, and makes the list cells (core `listSlots`: the cells go on after the ones the list has already).
// Does NOT: change the draft: it calls `apply` with the cells it made. It keeps only its own two choices.
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#601, src/renderer/screens/cellMapLists.ts `ListForm`). The first choice is the list the cell
//   has already, else the list the user put last (he usually puts its next column).
// Covering test: test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import { useState } from 'react';
import type { ListPart, MapSlot } from '../../../../core/excel-in/cellMap';
import { PART_LABEL, listSlots } from '../../../../core/excel-in/cellMapEdit';
import { comboPartOf } from '../../../../core/excel-in/cellMapCombo';
import { sourceFields, statesOf } from '../../../../core/excel-in/cellMapMulti';
import { STATE_TARGETS } from '../../../../core/excel-in/listSvc';
import { isPlacePart } from '../../../../core/excel-in/cellMapBeds';
import { today, type ISODate } from '../../../../core/lib/dates';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { comboOfSlot, comboSlot, type Combo } from '../model/combo';
import { partsOf, type ListGroups } from '../model/lists';
import { PartField } from './PartField';
import { StatesField } from './StatesField';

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

const lastList = (slots: MapSlot[]) => [...slots].reverse().find((slot) => slot.t === 'list');

/** The form. */
export function ListForm({ slots, refs, first, groups, apply, date = today(), dflt }: ListFormProps) {
  const last = lastList(slots);
  // P-178: with a ΔΝ list on the sheet the first choice is «Εξοδούχοι χωρίς ΔΝ», so the ΔΝ are not written twice
  const hasDn = slots.some((slot) => slot.t === 'list' && slot.state === 'out:DN');
  const own = first?.t === 'list' ? statesOf(first) : null;
  const lastState = last?.t === 'list' ? last.state : undefined;
  const start = own || [
    hasDn && (!lastState || lastState === 'out:OUT') ? 'out:EXIT' : lastState || dflt || STATE_TARGETS[0].value,
  ];
  const [states, setStates] = useState<string[]>(start);
  const [mix, setMix] = useState(first?.t === 'list' && first.mix === true);
  const [tag, setTag] = useState(first?.t === 'list' && first.tag === true);
  const [part, setPart] = useState<ListPart>(
    first?.t === 'list' && first.part !== 'own' ? first.part : 'name',
  );
  const [combo, setCombo] = useState<Combo | null>(comboOfSlot(first));
  const pick = (next: string[]) => {
    setStates(next);
    if (!partsOf(next[0], places).includes(part)) setPart('name');
  };
  const source = sourceFields(states, mix, tag);
  const places = !!useStore().state.roomPlans?.length;
  // own fields only are their own column: the numbers count on the cells with the same fields
  const cells = (): MapSlot[] => {
    const column = combo && comboPartOf(combo.parts, false) === 'own' ? 'own' : part;
    return listSlots(slots, refs, source.state, column, source, combo?.parts).map((cell) => comboSlot(cell, combo));
  };
  return (
    <div className="cmap__form">
      <StatesField
        states={states}
        onStates={pick}
        mix={mix}
        onMix={setMix}
        tag={tag}
        onTag={setTag}
        groups={groups}
        slots={slots}
        cells={refs.length}
        date={date}
      />
      <PartField
        id="cm-part2"
        options={partsOf(states[0], places || isPlacePart(part)).map((p) => ({ value: p, label: PART_LABEL[p] }))}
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
        <Button onClick={() => apply(cells())}>
          Βάλε {refs.length === 1 ? 'στο κελί' : 'στα ' + refs.length + ' κελιά'}
        </Button>
      </div>
    </div>
  );
}
