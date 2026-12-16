// «ΠΟΙΟΙ ΜΠΑΙΝΟΥΝ»: soldiers or cadre, the conditions as chips with «×», «+ όρος», and the groups of conditions «Ή».
//
// Purpose: `PeopleWho` draws the source choice, the chips of each group of conditions and the buttons that add a condition
//   (the same picker as «+ μόνο…») or a new group (Ή). A person goes in when he fits all the conditions of ANY group.
// Does NOT: ask the worker (usePeopleTable.ts) or hold the definition (the page does).
// Owner layer: renderer/pages/analyses. Why: mockup s2; the conditions are the engine filters, so the words and the picker are
//   the ones of the steps.
// Covering test: test/analyses-people-screen.test.ts.
import { useState } from 'react';
import { cx } from '../../../shared/lib/cx';
import { addCond, addGroup, dropCond, dropGroup, dropOnly, MAX_OR_GROUPS, withPeopleSource } from '../model/peopleEdit';
import type { PeopleDef, PeopleSource } from '../model/peopleDef';
import { peopleWord } from '../model/peopleTable';
import { filterText } from '../model/words';
import type { AnalysisModel } from '../model/useAnalysis';
import { FilterDialog } from './FilterDialog';

/** What the boxes of the page share: the definition and the way to change it. */
export interface PeopleBoxProps {
  m: AnalysisModel;
  d: PeopleDef;
  set: (f: (d: PeopleDef) => PeopleDef) => void;
}
const SOURCES: { id: PeopleSource; label: string }[] = [
  { id: 'people', label: 'Στρατιώτες' },
  { id: 'cadre', label: 'Στελέχη' },
];

/** The conditions of one group, with «+ όρος». */
function Group({
  d,
  g,
  set,
  onAdd,
}: {
  d: PeopleDef;
  g: number;
  set: PeopleBoxProps['set'];
  onAdd: (g: number) => void;
}) {
  return (
    <div className="an__pp-group">
      {g > 0 && <b className="an__pp-or">Ή</b>}
      {d.groups[g].map((f, i) => (
        <span key={f.field} className="an__chip">
          {filterText(d.source, f)}
          <button
            type="button"
            className="an__chip-x"
            aria-label={'Βγάλε τον όρο: ' + filterText(d.source, f)}
            onClick={() => set((x) => dropCond(x, g, i))}
          >
            ×
          </button>
        </span>
      ))}
      <button type="button" className="an__add" onClick={() => onAdd(g)}>
        + όρος
      </button>
      {g > 0 && (
        <button
          type="button"
          className="an__chip-x"
          aria-label="Βγάλε την ομάδα όρων"
          onClick={() => set((x) => dropGroup(x, g))}
        >
          ×
        </button>
      )}
    </div>
  );
}

/** The box. */
export function PeopleWho({ m, d, set }: PeopleBoxProps) {
  const [adding, setAdding] = useState<number | null>(null);
  const env = {
    scope: m.scope,
    all: m.all,
    q: { source: d.source, range: d.range, measure: { kind: 'count' as const } },
  };
  return (
    <section className="an__pp-box" aria-label="Ποιοι μπαίνουν">
      <b className="an__pp-title">ΠΟΙΟΙ ΜΠΑΙΝΟΥΝ</b>
      <div className="an__pp-row">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            className={cx('an__seg-btn', d.source === s.id && 'is-on')}
            aria-pressed={d.source === s.id}
            onClick={() => set((x) => withPeopleSource(x, s.id))}
          >
            {s.label} σε δύναμη
          </button>
        ))}
      </div>
      {d.only && (
        <div className="an__pp-row">
          <span className="an__chip">
            Μόνο τα {peopleWord(d.only.length)} που πάτησες
            <button
              type="button"
              className="an__chip-x"
              aria-label="Βγάλε τη λίστα των ατόμων"
              onClick={() => set(dropOnly)}
            >
              ×
            </button>
          </span>
        </div>
      )}
      {/* biome-ignore lint/suspicious/noArrayIndexKey: a group of conditions has no id of its own, and the list changes only at its end or by its place */}
      {!d.only && d.groups.map((_, g) => <Group key={g} d={d} g={g} set={set} onAdd={setAdding} />)}
      {!d.only && d.groups.length < MAX_OR_GROUPS && (
        <button type="button" className="an__add" onClick={() => set(addGroup)}>
          + ομάδα όρων (Ή)
        </button>
      )}
      {adding !== null && (
        <FilterDialog m={env} onClose={() => setAdding(null)} onFilter={(f) => set((x) => addCond(x, adding, f))} />
      )}
    </section>
  );
}
