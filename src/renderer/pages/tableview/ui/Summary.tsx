// The sentences under the title.
//
// Purpose: `Summary` = the sentences of `sayOf` for the answer shown.
// Does NOT: make a sentence.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { colById, sayOf, type ColDef } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import type { Shown } from '../model/useTable';

/** The columns of a question, in its order. */
export const useColumns = (ids: string[]): ColDef[] => {
  const { state } = useStore();
  return ids.flatMap((id) => colById(state, id) ?? []);
};

/** At most three sentences. */
export function Summary({ shown }: { shown: Shown | null }) {
  const cols = useColumns(shown?.def.cols ?? []);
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
