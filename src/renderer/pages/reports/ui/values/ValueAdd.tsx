// Έντυπα › «Πίνακας με αριθμούς», «+ Πρόσθεσε αριθμό»: the list of the measures in place of the rows.
//
// Purpose: `ValueAdd`.
// Does NOT: decide what is listed or what a press does (model/valAdd.ts).
// Owner layer: renderer/pages/reports. Why: same look and moves as the list of «+ Πρόσθεσε στήλη»
//   (ui/build/ColsEditor.tsx `ColAdd`), so the user learns it once.
// Covering test: test/reports-val-add.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { ValueTable } from '../../../../../shared/values';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import type { ColsView } from '../../model/useColsView';
import { addGroups, pressChip, type AddChip } from '../../model/valAdd';
import { MAX_ROWS, withRow } from '../../model/valRows';

const FULL = 'Ο πίνακας έχει ' + MAX_ROWS + ' γραμμές. Δεν χωράει άλλη.';
const KEPT = 'Η γραμμή έχει δικό σου κείμενο: σβήσε την από τις γραμμές.';

// the pane keeps the scroll of the rows, so the search box of the list can be above what shows
function scrollUp(el: HTMLElement | null) {
  for (let box = el?.parentElement; box; box = box.parentElement) {
    if (box.scrollTop > 0) box.scrollTop = 0;
  }
}

/** Props of `ValueAdd`. */
export interface ValueAddProps {
  t: ValueTable;
  set: (t: ValueTable) => void;
  cv: ColsView;
}

/** The chips of the measures, with a search; the last entry is a row the user makes himself. */
export function ValueAdd({ t, set, cv }: ValueAddProps) {
  const { state } = useStore();
  const [open, setOpen] = useState<string[]>([]);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => scrollUp(top.current), []);
  const groups = addGroups(state, t, cv.q, open);
  const full = t.rows.length >= MAX_ROWS;
  const press = (chip: AddChip) => {
    const done = pressChip(t, chip);
    if (!done) return;
    set(done.t);
    cv.added(done.at, done.said);
  };
  const own = () => {
    set(withRow(t, false, state.settings));
    cv.back(t.rows.length);
  };
  return (
    <div className="repick__add repcols__add repvals" ref={top}>
      <div className="repick__addhead">
        <Button variant="ghost" size="sm" onClick={() => cv.setAdd(false)}>
          ‹ Πίσω στις γραμμές
        </Button>
        <input
          className="ui-input repick__find"
          aria-label="Ψάξε αριθμό"
          placeholder="Ψάξε: άδεια, όχημα, ποινή…"
          value={cv.q}
          onChange={(e) => cv.setQ(e.target.value)}
        />
      </div>
      <h3 className="repick__addtitle">Πρόσθεσε αριθμό</h3>
      <p className="note" role="status">
        {cv.said || (full ? FULL : '')}
      </p>
      {groups.map((g) => (
        <section key={g.key}>
          <h4 className="repick__gh">{g.title}</h4>
          <div className="rep-chips">
            {g.chips.map((c) => (
              <button
                key={c.id}
                type="button"
                className="ui-chip"
                aria-pressed={c.pressed}
                data-tip={c.kept ? KEPT : full && !c.pressed ? FULL : undefined}
                disabled={full && !c.pressed}
                onClick={() => press(c)}
              >
                {c.name}
              </button>
            ))}
            {g.more > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setOpen((o) => [...o, g.key])}>
                {'Δείξε και τα άλλα ' + g.more}
              </Button>
            )}
          </div>
        </section>
      ))}
      {!groups.length && <div className="empty">Δεν βρέθηκε αριθμός με αυτό το όνομα.</div>}
      <div className="repcols__foot">
        <Button variant="outline" disabled={full} why={'Ως ' + MAX_ROWS + ' γραμμές'} onClick={own}>
          Δικός μου υπολογισμός
        </Button>
      </div>
    </div>
  );
}
