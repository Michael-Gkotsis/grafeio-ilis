// «Φέρε τα δεδομένα από αντίγραφο…» of the welcome card of «Σήμερα».
// Purpose: `BringData` is the second main button of an empty PC: pick a backup file, one question with its day and hour,
//   restore. A sergeant whose PC died starts from his copy, not from zero (P-225).
// Does NOT: ask main by itself (features/restore-backup does) or import the Δυναμολόγιο.
// Owner layer: renderer/pages/today. Why: the welcome card is a plain function, so the hook lives in this component.
// Covering test: test/backups-restore.test.ts.
import { RestoreDialog, useRestore } from '../../../features/restore-backup';
import { Button } from '../../../shared/ui';

/** The button and its question. */
export function BringData() {
  const restore = useRestore();
  return (
    <>
      <Button variant="outline" onClick={restore.bring}>
        Φέρε τα δεδομένα από αντίγραφο…
      </Button>
      <RestoreDialog m={restore} />
    </>
  );
}
