// The sentences under the title.
//
// Purpose: `Summary` = the sentences of `sayOf` for the answer shown.
// Does NOT: make a sentence.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { sayOf, type ColDef, type TableDef } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { colOf } from '../model/edit';
import { homed } from '../model/shownCols';
import type { Shown } from '../model/useTable';

/** The columns of a question, in its order; `def` = its rows and own columns. */
export const useColumns = (def: TableDef | undefined): ColDef[] => {
  const { state } = useStore();
  return def ? def.cols.flatMap((id) => colOf(state, def, id) ?? []).map((c) => homed(state.settings, c)) : [];
};

/** At most three sentences. */
export function Summary({ shown }: { shown: Shown | null }) {
  const cols = useColumns(shown?.def);
  // a comparison says what it compares in its own line
  const list = shown && !shown.def.cmp ? sayOf(shown.def, shown.answer, cols) : [];
  return (
    <div className="tv__say">
      {list.map((s) => (
        <p key={s.map((part) => part.t).join('')}>
          {/* why the place as key: two bold parts can say the same number */}
          {/* biome-ignore lint/suspicious/noArrayIndexKey: a part of a sentence is its place */}
          {s.map((part, i) => (part.b ? <b key={i}>{part.t}</b> : part.t))}
        </p>
      ))}
      {shown?.answer.note && <p className="tv__asnote">{shown.answer.note}</p>}
    </div>
  );
}
