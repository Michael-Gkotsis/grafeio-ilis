// «+ μόνο…»: first the field (a list with a search), then the value, then the filter goes into the sentence.
//
// Purpose: `FilterDialog` has two steps in one window: the list of fields of the source, and `FilterValue` for the chosen
//   one. A second filter on the same field replaces the first (`withFilter`).
// Does NOT: build the filter from the value (ui/FilterValue.tsx), change a question (the caller does, through `onFilter`) or run it.
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import type { FieldDef, Filter } from '../../../../core/analytics/types';
import { norm } from '../../../../shared/text';
import { Button, Dialog } from '../../../shared/ui';
import { TYPE_MARK } from '../model/sourcePress';
import { filterFields } from '../model/words';
import { useOwnPerson } from '../model/useOwnPerson';
import { FilterValue, type FilterEnv } from './FilterValue';

/** The picker. */
export function FilterDialog({
  m,
  onClose,
  onFilter,
  start,
}: {
  /** What the picker reads: the office, whether it is «Όλη η Μονάδα», and the question whose source and days it lists. */
  m: FilterEnv;
  onClose: () => void;
  /** The filter the user made. */
  onFilter: (f: Filter) => void;
  /** Opens on the value of this field (a press in the list of data). */
  start?: FieldDef;
}) {
  const ownPerson = useOwnPerson();
  const [def, setDef] = useState<FieldDef | null>(start ?? null);
  const [text, setText] = useState('');
  const fields = filterFields(m.q.source, m.all, ownPerson).filter((f) => norm(f.label).includes(norm(text)));
  const done = (f: Filter) => {
    onFilter(f);
    onClose();
  };
  return (
    <Dialog
      title={def ? 'Μόνο: ' + def.label : 'Μόνο… (διάλεξε στοιχείο)'}
      onClose={onClose}
      footer={
        def ? (
          <Button variant="outline" onClick={() => setDef(null)}>
            ‹ Άλλο στοιχείο
          </Button>
        ) : (
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
        )
      }
    >
      {def ? (
        <FilterValue m={m} def={def} onDone={done} />
      ) : (
        <div className="an__fields">
          <input
            className="ui-input"
            aria-label="Βρες στοιχείο"
            placeholder="Βρες στοιχείο…"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <ul className="an__field-list">
            {fields.map((f, i) => (
              <li key={f.key} className={f.grp && f.grp !== fields[i - 1]?.grp ? 'an__field-grp' : undefined}>
                {f.grp && f.grp !== fields[i - 1]?.grp && <b className="an__field-head">{f.grp}</b>}
                <button type="button" className="an__field" onClick={() => setDef(f)}>
                  <span className="an__field-ty" aria-hidden="true">
                    {TYPE_MARK[f.type]}
                  </span>
                  {f.label}
                </button>
              </li>
            ))}
            {fields.length === 0 && <li className="an__none">Τίποτα δεν ταιριάζει</li>}
          </ul>
        </div>
      )}
    </Dialog>
  );
}
