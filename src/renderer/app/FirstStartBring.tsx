// «Άλλαξες υπολογιστή; Φέρε τα δεδομένα από αντίγραφο…» inside the wizard «Πρώτο άνοιγμα».
//
// Purpose: `FirstStartBring` = the same flow as the welcome card of «Σήμερα» (features/restore-backup: pick a copy, one question, restore).
// Does NOT: restore by itself or draw the wizard. It is a lazy part of the app layer, so the first file of the app does not grow.
// Owner layer: renderer/app. Why: PB.1a; the wizard (a feature) may not import another feature, so the app layer gives it this button.
// Covering test: test/pb1-first-start-ui.test.ts.
import { RestoreDialog, useRestore } from '../features/restore-backup';
import { Button } from '../shared/ui';

/** The button and its question. */
export function FirstStartBring() {
  const restore = useRestore();
  return (
    <>
      <Button variant="ghost" onClick={restore.bring}>
        Άλλαξες υπολογιστή; Φέρε τα δεδομένα από αντίγραφο…
      </Button>
      <RestoreDialog m={restore} />
    </>
  );
}
