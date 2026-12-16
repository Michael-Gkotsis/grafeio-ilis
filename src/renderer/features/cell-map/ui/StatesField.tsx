// «Από ποιες καταστάσεις» of a name list on the screen «Χάρτης…»: ticks, order, the tag and the sample (PC.3, mockup C6).
//
// Purpose: `StatesField` = the tick list of the sources with the order number and ▲ ▼ of each ticked one, the folded «Και:»
//   line, «Σειρά στη λίστα», the tag «Και την κατάσταση στο τέλος» and the sample «Σήμερα, …: N άτομα, M κελιά».
// Does NOT: make the cells (ListForm does, with `sourceFields`) or find the people (the sample calls `listRows`, the same
//   function as the export, so it never disagrees with the paper).
// Owner layer: renderer/features/cell-map.
// Why: one state ticked is the list of today; two or more is the new list of many states. The user sees at once who goes in.
// Covering test: test/pc3-screen.test.ts.
import type { ReactNode } from 'react';
import { listCells } from '../../../../core/excel-in/cellMap';
import { listKey, listRows } from '../../../../core/excel-in/cellMapLists';
import { moveState, multiPlan, pickStates, sourceFields, shortState } from '../../../../core/excel-in/cellMapMulti';
import type { MapSlot } from '../../../../core/excel-in/cellMap';
import type { ISODate } from '../../../../core/lib/dates';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { alreadyAt, splitChoices, stateCode, type StateChoice } from '../model/multi';
import type { ListGroups } from '../model/lists';
import { dayLabel } from './PartField';

/** Props of `StatesField`. */
export interface StatesFieldProps {
  /** The ticked sources, in order (at least one). */
  states: string[];
  onStates: (states: string[]) => void;
  mix: boolean;
  onMix: (mix: boolean) => void;
  tag: boolean;
  onTag: (tag: boolean) => void;
  groups: ListGroups;
  /** The cells of the draft, for «ήδη στο B23» and the rows the list has. */
  slots: MapSlot[];
  /** How many cells the user is putting now. */
  cells: number;
  date: ISODate;
}

const SAMPLE_ROWS = 6;

/** One tick row: the box, the name, and for a ticked source its number and ▲ ▼. */
function StateRow({ choice, props }: { choice: StateChoice; props: StatesFieldProps }): ReactNode {
  const { states, onStates, slots } = props;
  const at = states.indexOf(choice.value);
  const there = alreadyAt(slots, choice.value);
  const last = at === states.length - 1;
  return (
    <li className="cmap__state">
      <label className="cmap__statename">
        <input
          type="checkbox"
          className="ui-check"
          checked={at >= 0}
          onChange={() => onStates(pickStates(states, choice.value))}
        />
        {choice.label}
      </label>
      {at >= 0 && states.length > 1 && (
        <span className="cmap__stateorder">
          <b className="cmap__statenum">{at + 1}</b>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Πάνω: ' + shortState(choice.value)}
            disabled={at <= 0}
            onClick={() => onStates(moveState(states, choice.value, -1))}
          >
            ▲
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={'Κάτω: ' + shortState(choice.value)}
            disabled={last}
            onClick={() => onStates(moveState(states, choice.value, 1))}
          >
            ▼
          </Button>
        </span>
      )}
      {at < 0 && there && <span className="cmap__statehint">ήδη στο {there}</span>}
    </li>
  );
}

/** The sample under the ticks: who goes in today, in which cell order, and the men who are in two ticked states. */
function Sample({ props }: { props: StatesFieldProps }) {
  const { state } = useStore();
  const { states, mix, tag, slots, cells, date } = props;
  const fields = sourceFields(states, mix, tag);
  const key = listKey(fields);
  const have = listCells(slots).get(key)?.size ?? 0;
  const plan = multiPlan(state, date, listRows(state, date, key), states, have + cells);
  return (
    <div className="cmap__statesample">
      <div className="cmap__samplehead">
        {dayLabel(date)}: {plan.people} {plan.people === 1 ? 'άτομο' : 'άτομα'}, {plan.cells}{' '}
        {plan.cells === 1 ? 'κελί' : 'κελιά'}
      </div>
      <ol className="cmap__samplelist">
        {plan.rows.slice(0, SAMPLE_ROWS).map((row, i) => (
          <li key={row.id} className="cmap__samplerow">
            {i + 1} {row.name}
            <span className="cmap__samplewhy">{row.text}</span>
          </li>
        ))}
      </ol>
      {plan.rows.length > SAMPLE_ROWS && (
        <div className="cmap__statehint">και {plan.rows.length - SAMPLE_ROWS} ακόμα</div>
      )}
      {plan.notes.map((note) => (
        <div key={note} className="cmap__statenote">
          {note}
        </div>
      ))}
    </div>
  );
}

/** The field. */
export function StatesField(props: StatesFieldProps) {
  const { states, mix, onMix, tag, onTag, groups } = props;
  const { main, more } = splitChoices(groups);
  const many = states.length > 1;
  const hidden = states.some((one) => more.some((item) => item.value === one));
  return (
    <div className="field">
      <span className="field__label">Από ποιες καταστάσεις (μία ή περισσότερες)</span>
      <ul className="cmap__states">
        {main.map((choice) => (
          <StateRow key={choice.value} choice={choice} props={props} />
        ))}
      </ul>
      <details className="cmap__statemore" open={hidden}>
        <summary>
          Και:{' '}
          {more
            .slice(0, 4)
            .map((item) => item.label.replace(/ \(.*$/, ''))
            .join(' · ')}
          …
        </summary>
        <ul className="cmap__states">
          {more.map((choice) => (
            <StateRow key={choice.value} choice={choice} props={props} />
          ))}
        </ul>
      </details>
      {many && (
        <div className="cmap__stateopts" role="radiogroup" aria-label="Σειρά στη λίστα">
          <span className="field__label">Σειρά στη λίστα</span>
          <label>
            <input type="radio" name="cm-mix" checked={!mix} onChange={() => onMix(false)} />
            Πρώτα η 1η κατάσταση, μετά η 2η
          </label>
          <label>
            <input type="radio" name="cm-mix" checked={mix} onChange={() => onMix(true)} />
            Όλοι μαζί, σειρά Δυναμολογίου
          </label>
        </div>
      )}
      {many && (
        <label className="cmap__statetag">
          <input type="checkbox" className="ui-check" checked={tag} onChange={(e) => onTag(e.target.checked)} />
          Και την κατάσταση στο τέλος:{' '}
          {states.map((one) => '«(' + (stateCode(one) || shortState(one)) + ')»').join(', ')}
        </label>
      )}
      <Sample props={props} />
    </div>
  );
}
