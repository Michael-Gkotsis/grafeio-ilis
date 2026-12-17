// The states of one block of the lists of another unit: ticks, order, the tag and the sample of today (PG.1, mockup C6).
//
// Purpose: `StatesBox` = the tick list of the states under the select of a block that is a state, the number and ▲ ▼ of each
//   ticked one, «Σειρά στη λίστα», «Και την κατάσταση στο τέλος» and the sample «Σήμερα: N άτομα, M γραμμές».
// Does NOT: save anything (it calls `onValue` with the value to store) or find the people (the sample calls `blockRows`, the
//   function the export calls, so the sample never disagrees with the paper).
// Owner layer: renderer/features/list-map. Imports shared/ and core only.
// Why: ONE state ticked is the value `st:NOS` of today (nothing new is stored); two or more are `multi:…` (listMultiValue.ts).
// Covering test: test/pg1-screen.test.ts.
import type { ReactNode } from 'react';
import { moveState, multiPlan, pickStates, shortState } from '../../../../core/excel-in/cellMapMulti';
import { blockRows, stateCode } from '../../../../core/excel-in/listMultiRows';
import { multiBlock, readMultiBlock, statesOfBlock } from '../../../../core/excel-in/listMultiValue';
import { STATE_TARGETS } from '../../../../core/excel-in/listSvc';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';

/** Props of `StatesBox`. */
export interface StatesBoxProps {
  /** The stored value of the block now: `st:…` or `multi:…`. */
  value: string;
  /** The lines the block has in the file (for the sample). */
  lines: number;
  /** The new value to store. */
  onValue: (value: string) => void;
}

const SAMPLE_ROWS = 6;

/** One tick row: the box, the name, and for a ticked state its number and ▲ ▼. */
function StateRow(p: {
  state: string;
  label: string;
  states: string[];
  flags: { mix: boolean; tag: boolean };
  set: (s: string[], f: { mix: boolean; tag: boolean }) => void;
}): ReactNode {
  const { state, states: order, flags, set } = p;
  const states = order;
  const at = states.indexOf(state);
  return (
    <li className="tmstates__row">
      <label className="tmstates__name">
        <input
          type="checkbox"
          className="ui-check"
          checked={at >= 0}
          onChange={() => set(pickStates(states, state), flags)}
        />
        {p.label}
      </label>
      {at >= 0 && states.length > 1 && (
        <span className="tmstates__order">
          <b className="tmstates__num">{at + 1}</b>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Πάνω: ' + shortState(state)}
            disabled={at <= 0}
            onClick={() => set(moveState(states, state, -1), flags)}
          >
            ▲
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Κάτω: ' + shortState(state)}
            disabled={at >= order.length - 1}
            onClick={() => set(moveState(states, state, 1), flags)}
          >
            ▼
          </Button>
        </span>
      )}
    </li>
  );
}

/** The sample: who goes in today, from which state, and the men who are in two ticked states. */
function Sample({ value, lines }: { value: string; lines: number }) {
  // Why: the body of the window is also drawn alone, with no store (test/form-edit.test.ts): then no sample.
  const store: ReturnType<typeof useStore> | null = useStore();
  if (!store) return null;
  const { state, today } = store;
  const states = statesOfBlock(value);
  const plan = multiPlan(state, today, blockRows(state, today, value), states, lines);
  return (
    <div className="tmstates__sample">
      <div className="tmstates__head">
        Σήμερα: {plan.people} {plan.people === 1 ? 'άτομο' : 'άτομα'}, {plan.cells}{' '}
        {plan.cells === 1 ? 'γραμμή' : 'γραμμές'} στο αρχείο
      </div>
      {plan.rows.slice(0, SAMPLE_ROWS).map((row, i) => (
        <div key={row.id}>
          {i + 1} {row.name} <span className="tmstates__why">{row.text}</span>
        </div>
      ))}
      {plan.rows.length > SAMPLE_ROWS && (
        <div className="tmstates__why">και {plan.rows.length - SAMPLE_ROWS} ακόμα</div>
      )}
      {plan.notes.map((note) => (
        <div key={note} className="tmstates__note">
          {note}
        </div>
      ))}
    </div>
  );
}

/** The box. */
export function StatesBox({ value, lines, onValue }: StatesBoxProps) {
  const states = statesOfBlock(value);
  const flags = { mix: readMultiBlock(value)?.mix === true, tag: readMultiBlock(value)?.tag === true };
  const set = (next: string[], f: { mix: boolean; tag: boolean }) => onValue(multiBlock(next, f.mix, f.tag));
  const many = states.length > 1;
  return (
    <div className="tmstates">
      <span className="field__label">Από ποιες καταστάσεις (μία ή περισσότερες)</span>
      <ul className="tmstates__list">
        {STATE_TARGETS.map((t) => (
          <StateRow key={t.value} state={t.value} label={t.label} states={states} flags={flags} set={set} />
        ))}
      </ul>
      {many && (
        <div className="tmstates__opts" role="radiogroup" aria-label="Σειρά στη λίστα">
          <span className="field__label">Σειρά στη λίστα</span>
          <label>
            <input
              type="radio"
              name={'tm-mix-' + value}
              checked={!flags.mix}
              onChange={() => set(states, { ...flags, mix: false })}
            />
            Πρώτα η 1η κατάσταση, μετά η 2η
          </label>
          <label>
            <input
              type="radio"
              name={'tm-mix-' + value}
              checked={flags.mix}
              onChange={() => set(states, { ...flags, mix: true })}
            />
            Όλοι μαζί, σειρά Δυναμολογίου
          </label>
          <label>
            <input
              type="checkbox"
              className="ui-check"
              checked={flags.tag}
              onChange={(e) => set(states, { ...flags, tag: e.target.checked })}
            />
            Και την κατάσταση στο τέλος:{' '}
            {states.map((one) => '«(' + (stateCode(one) || shortState(one)) + ')»').join(', ')}
          </label>
        </div>
      )}
      <Sample value={value} lines={lines} />
    </div>
  );
}
