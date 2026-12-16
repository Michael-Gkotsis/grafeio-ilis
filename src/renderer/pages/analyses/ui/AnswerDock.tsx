// The bar at the bottom of the answer page: «Αποθήκευση» and «Αποθήκευση σε Excel».
//
// Purpose: `AnswerDock` is sticky at the bottom; «Αποθήκευση» keeps the question (a name the first time) and is inside
//   `<Writable>`; «Αποθήκευση σε Excel» writes a NEW file from the table on the screen, so it works in every scope.
// «Βάλ' το σε έντυπο…» (L25.8a) is in `<Writable>` too and shows only for the table view of the answer.
// Does NOT: print (no print path exists for an analysis; «Στον πίνακα ελέγχου» comes in a later PR).
// Owner layer: renderer/pages/analyses. Why: mockup b3.
// Covering test: test/analyses-screen.test.ts.
import { Button } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import type { KeptModel } from '../model/useKept';

/** The bar. `excel` = null while there is no answer to write; `form` = null when the answer is not shown as a table. */
export function AnswerDock({
  k,
  excel,
  busy,
  form = null,
}: {
  k: KeptModel;
  excel: (() => void) | null;
  busy: boolean;
  form?: (() => void) | null;
}) {
  return (
    <div className="an__dock">
      <Writable>
        <Button
          disabled={k.locked || (!!k.current && !k.changed)}
          why={k.locked ? 'Η ανάλυση είναι από άλλο γραφείο: κάνε αντιγραφή' : 'Δεν άλλαξε κάτι από την αποθηκευμένη'}
          onClick={k.save}
        >
          Αποθήκευση
        </Button>
      </Writable>
      <Button variant="outline" disabled={!excel || busy} why="Περίμενε την απάντηση" onClick={() => excel?.()}>
        Αποθήκευση σε Excel
      </Button>
      {form && (
        <Writable>
          <Button variant="outline" onClick={form}>
            Βάλ' το σε έντυπο…
          </Button>
        </Writable>
      )}
      <span className="an__dock-sp" />
    </div>
  );
}
