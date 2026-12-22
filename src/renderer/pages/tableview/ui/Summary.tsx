// The sentences under the title.
//
// Purpose: `Summary` = the sentences of `sayOf` for the answer shown.
// Does NOT: make a sentence.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { sayOf, type ColDef, type RowSpec } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { colOf } from '../model/edit';
import type { Shown } from '../model/useTable';

/** The columns of a question, in its order; `row` = its rows (a thing has its own columns). */
export const useColumns = (ids: string[], row?: RowSpec): ColDef[] => {
  const { state } = useStore();
  return ids.flatMap((id) => colOf(state, row ?? { by: 'person' }, id) ?? []);
};

/** At most three sentences. */
export function Summary({ shown }: { shown: Shown | null }) {
  const cols = useColumns(shown?.def.cols ?? [], shown?.def.row);
  const list = shown ? sayOf(shown.def, shown.answer, cols) : [];
  return (
    <div className="tv__say">
      {list.map((s) => (
        <p key={s.map((part) => part.t).join('')}>
          {s.map((part) => (part.b ? <b key={part.t}>{part.t}</b> : part.t))}
        </p>
      ))}
    </div>
  );
}
