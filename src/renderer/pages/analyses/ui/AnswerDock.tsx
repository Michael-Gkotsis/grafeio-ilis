// The bar at the bottom of the answer page: «Αποθήκευση» and «Αποθήκευση σε Excel».
//
// Purpose: `AnswerDock` is sticky at the bottom; «Αποθήκευση» keeps the question (a name the first time) and is inside
//   `<Writable>`; «Αποθήκευση σε Excel» writes a NEW file from the table on the screen, so it works in every scope.
// Does NOT: print (no print path exists for an analysis; «Στον πίνακα ελέγχου» and «Βάλ' το σε έντυπο…» come in later PRs).
// Owner layer: renderer/pages/analyses. Why: mockup b3.
// Covering test: test/analyses-screen.test.ts.
import { Button } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import type { KeptModel } from '../model/useKept';

/** The bar. `excel` = null while there is no answer to write. */
export function AnswerDock({ k, excel, busy }: { k: KeptModel; excel: (() => void) | null; busy: boolean }) {
  return (
    <div className="an__dock">
      <Writable>
        <Button disabled={!!k.current && !k.changed} why="Δεν άλλαξε κάτι από την αποθηκευμένη" onClick={k.save}>
          Αποθήκευση
        </Button>
      </Writable>
      <Button variant="outline" disabled={!excel || busy} why="Περίμενε την απάντηση" onClick={() => excel?.()}>
        Αποθήκευση σε Excel
      </Button>
      <span className="an__dock-sp" />
    </div>
  );
}
