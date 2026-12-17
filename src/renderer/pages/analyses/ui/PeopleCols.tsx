// «ΣΤΗΛΕΣ»: the columns as chips and the list «+ στήλη» (person fields, numbers for each person, own fields «ανά άτομο»).
//
// Purpose: `PeopleCols` draws «Βαθμός και όνομα» (always first) and the chips of the other columns with «×»; `ColPick` is the
//   window that adds one, in three groups with a search.
// Does NOT: ask the worker or change the order of the columns (a column is added at the end).
// Owner layer: renderer/pages/analyses. Why: mockup s2; a number for each person is ONE engine question per column, so the
//   window says what each one counts and that «Τελευταία υπηρεσία» is not there yet.
// Covering test: test/analyses-people-screen.test.ts.
import { useState } from 'react';
import { norm } from '../../../../shared/text';
import { Button, Dialog } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { fieldsOf } from '../model/fieldPick';
import { OWN_GROUP } from '../../../../core/analytics/personOwn';
import { useOwnPerson } from '../model/useOwnPerson';
import { fieldCol, fieldChoices, numCatalog, type PeopleCol, type PeopleDef } from '../model/peopleDef';
import { addCol, dropCol, MAX_PEOPLE_COLS } from '../model/peopleEdit';
import { colWord, ownCols } from '../model/peopleCols';
import type { PeopleBoxProps } from './PeopleWho';

const NOT_YET = 'Η στήλη «Τελευταία υπηρεσία» (ημερομηνία) δεν υπάρχει ακόμα.';

/** One row of the window: a button that adds the column. */
function Row({ c, d, text, onPick }: { c: PeopleCol; d: PeopleDef; text: string; onPick: (c: PeopleCol) => void }) {
  const had = d.cols.some((x) => x.id === c.id);
  return (
    <li>
      <button type="button" className="an__field" disabled={had} onClick={() => onPick(c)}>
        {text}
        {had && <small> · έχει μπει</small>}
      </button>
    </li>
  );
}
/** The window that adds a column. */
function ColPick({ m, d, set, onClose }: PeopleBoxProps & { onClose: () => void }) {
  const { state } = useStore();
  const ownPerson = useOwnPerson();
  const [text, setText] = useState('');
  const has = (s: string) => norm(s).includes(norm(text));
  const pick = (c: PeopleCol) => {
    set((x) => addCol(x, c));
    onClose();
  };
  const fields = fieldChoices(d.source, m.all, ownPerson).filter((f) => has(f.label));
  const nums = numCatalog(d.source).filter((n) => has(n.col.label));
  const own = ownCols(fieldsOf(state.anaDefs ?? [])).filter((c) => has(c.label));
  return (
    <Dialog
      title="Πρόσθεσε στήλη"
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Άκυρο
        </Button>
      }
    >
      <div className="an__fields">
        <input
          className="ui-input"
          aria-label="Βρες στήλη"
          placeholder="Βρες στήλη…"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <h3 className="an__pp-sub">Αριθμοί ανά άτομο</h3>
        <ul className="an__field-list">
          {nums.map((n) => (
            <Row key={n.col.id} c={n.col} d={d} text={n.col.label} onPick={pick} />
          ))}
        </ul>
        <p className="an__note">{NOT_YET}</p>
        {own.length > 0 && <h3 className="an__pp-sub">Δικά μου πεδία «ανά άτομο»</h3>}
        <ul className="an__field-list">
          {own.map((c) => (
            <Row key={c.id} c={c} d={d} text={'ƒ ' + c.label} onPick={pick} />
          ))}
        </ul>
        <h3 className="an__pp-sub">Στοιχεία του ατόμου</h3>
        <ul className="an__field-list">
          {fields
            .filter((f) => !f.grp)
            .map((f) => (
              <Row key={f.key} c={fieldCol(f.key)} d={d} text={f.label} onPick={pick} />
            ))}
        </ul>
        {fields.some((f) => f.grp) && <h3 className="an__pp-sub">{OWN_GROUP}</h3>}
        <ul className="an__field-list">
          {fields
            .filter((f) => f.grp)
            .map((f) => (
              <Row key={f.key} c={fieldCol(f.key, f.label)} d={d} text={f.label} onPick={pick} />
            ))}
        </ul>
      </div>
    </Dialog>
  );
}

/** The box. */
export function PeopleCols(p: PeopleBoxProps) {
  const [adding, setAdding] = useState(false);
  const { d, set } = p;
  return (
    <section className="an__pp-box" aria-label="Στήλες">
      <b className="an__pp-title">ΣΤΗΛΕΣ</b>
      <div className="an__pp-row">
        <span className="an__chip">Βαθμός και όνομα</span>
        {d.cols.map((c) => (
          <span key={c.id} className="an__chip">
            {colWord(d.source, c)}
            <button
              type="button"
              className="an__chip-x"
              aria-label={'Βγάλε τη στήλη: ' + colWord(d.source, c)}
              onClick={() => set((x) => dropCol(x, c.id))}
            >
              ×
            </button>
          </span>
        ))}
        {d.cols.length < MAX_PEOPLE_COLS && (
          <button type="button" className="an__add" onClick={() => setAdding(true)}>
            + στήλη
          </button>
        )}
      </div>
      {adding && <ColPick {...p} onClose={() => setAdding(false)} />}
    </section>
  );
}
