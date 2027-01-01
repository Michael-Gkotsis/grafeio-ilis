// «Ζητά από τα δικά μου πεδία» in the service form, under «Ποιοι μπαίνουν στις θέσεις».
//
// Purpose: `NeedField` gives the shared `NeedEditor` the conditions of the form.
// Does NOT: judge or save anything.
// Owner layer: renderer/features/duty-blocks. Why: the editor is shared with the services of στελέχη (entities/own-field).
// Covering test: test/own-fields-duty-screen.test.ts.
import { NeedEditor } from '../../../entities/own-field';
import type { BlockFormState } from '../model/useBlockForm';

/** The conditions of one service; for «Μόνο στελέχη» they are asked of the στελέχη. */
export function NeedField({ form, id }: { form: BlockFormState; id: string }) {
  const { f, set } = form;
  return (
    <NeedEditor
      id={id}
      who={f.who === 'cadre' ? 'c' : 'p'}
      list={f.need}
      loose={f.needLoose}
      onChange={(x) => set({ need: x.list, needLoose: x.loose })}
    />
  );
}
