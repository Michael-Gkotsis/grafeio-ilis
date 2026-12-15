// «+ μόνο…»: first the field (a list with a search), then the value, then the filter goes into the sentence.
//
// Purpose: `FilterDialog` has two steps in one window: the list of fields of the source, and `FilterValue` for the chosen
//   one. A second filter on the same field replaces the first (`withFilter`).
// Does NOT: build the filter from the value (ui/FilterValue.tsx) or run the question. With `onPick` the filter goes to
//   the caller (a part of an own measure) and the question does not change.
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import type { FieldDef, Filter } from '../../../../core/analytics/types';
import { norm } from '../../../../shared/text';
import { Button, Dialog } from '../../../shared/ui';
import { TYPE_MARK } from '../model/dataList';
import { withFilter } from '../model/edit';
import type { AnalysisModel } from '../model/useAnalysis';
import { filterFields } from '../model/words';
import { FilterValue } from './FilterValue';

/** The picker. */
export function FilterDialog({
  m,
  onClose,
  start,
  onPick,
}: {
  m: AnalysisModel;
  onClose: () => void;
  /** Opens on the value of this field (a press in the list of data). */
  start?: FieldDef;
  /** Gets the filter in place of the question (the «Μόνο κάποιοι…» of a part of an own measure, L25.7). */
  onPick?: (f: Filter) => void;
}) {
  const [def, setDef] = useState<FieldDef | null>(start ?? null);
  const [text, setText] = useState('');
  const fields = filterFields(m.q.source, m.all).filter((f) => norm(f.label).includes(norm(text)));
  const done = (f: Filter) => {
    if (onPick) onPick(f);
    else m.setQ((x) => withFilter(x, f));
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
            {fields.map((f) => (
              <li key={f.key}>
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
