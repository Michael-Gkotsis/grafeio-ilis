// «ΟΜΑΔΕΣ ΚΑΙ ΣΕΙΡΑ»: the field the rows are grouped by, the order of the rows, and the bar inside the cells of a number column.
//
// Purpose: `PeopleLook` draws three small choices (a list each) and the button that turns the order up or down.
// Does NOT: sort or group anything (peopleTable.ts does) or ask the worker.
// Owner layer: renderer/pages/analyses. Why: mockup s2; the lists offer only what the table has (a column that left is not offered).
// Covering test: test/analyses-people-screen.test.ts.
import { Select } from '../../../shared/ui';
import { NAME_COL, fieldChoices } from '../model/peopleDef';
import { colWord } from '../model/peopleCols';
import { withBar, withGroupBy, withOrder } from '../model/peopleEdit';
import { useOwnPerson } from '../model/useOwnPerson';
import type { PeopleBoxProps } from './PeopleWho';

const NONE = '';
/** The box. */
export function PeopleLook({ m, d, set }: PeopleBoxProps) {
  const ownPerson = useOwnPerson();
  const bars = d.cols.filter((c) => c.kind !== 'field');
  const dir = d.order?.dir ?? 'desc';
  return (
    <section className="an__pp-box" aria-label="Ομάδες και σειρά">
      <b className="an__pp-title">ΟΜΑΔΕΣ ΚΑΙ ΣΕΙΡΑ</b>
      <div className="an__pp-pick">
        <span>Ομάδες ανά</span>
        <Select
          className="ui-select"
          aria-label="Ομάδες ανά"
          value={d.groupBy ?? NONE}
          onChange={(e) => set((x) => withGroupBy(x, e.target.value || null))}
        >
          <option value={NONE}>Χωρίς ομάδες</option>
          {fieldChoices(d.source, m.all, ownPerson).map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="an__pp-pick">
        <span>Σειρά</span>
        <Select
          className="ui-select"
          aria-label="Σειρά"
          value={d.order?.col ?? NONE}
          onChange={(e) => set((x) => withOrder(x, e.target.value || null, dir))}
        >
          <option value={NONE}>Όπως τα ξέρει η εφαρμογή (όνομα)</option>
          <option value={NAME_COL}>Βαθμός και όνομα</option>
          {d.cols.map((c) => (
            <option key={c.id} value={c.id}>
              {colWord(d.source, c)}
            </option>
          ))}
        </Select>
        <button
          type="button"
          className="an__seg-btn"
          aria-label={dir === 'desc' ? 'Από τον μεγαλύτερο' : 'Από τον μικρότερο'}
          disabled={!d.order}
          onClick={() => set((x) => withOrder(x, x.order?.col ?? null, dir === 'desc' ? 'asc' : 'desc'))}
        >
          {dir === 'desc' ? '↓' : '↑'}
        </button>
      </div>
      <div className="an__pp-pick">
        <span>Μπάρα στη στήλη</span>
        <Select
          className="ui-select"
          aria-label="Μπάρα στη στήλη"
          value={d.bar ?? NONE}
          onChange={(e) => set((x) => withBar(x, e.target.value || null))}
        >
          <option value={NONE}>Χωρίς μπάρα</option>
          {bars.map((c) => (
            <option key={c.id} value={c.id}>
              {colWord(d.source, c)}
            </option>
          ))}
        </Select>
      </div>
    </section>
  );
}
