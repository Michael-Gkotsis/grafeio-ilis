// The note on «Σήμερα» after a restore: the data are from a copy and the papers of today were not written again.
// Purpose: `RestoredNote` shows it from the mark main keeps in meta.json (`boot.restoredFrom`) until «Κλείσε».
// Does NOT: write any paper or decide the hold (main/app/boot.ts does, with `holdPastForms`).
// Owner layer: renderer/features/restore-backup. Why: P-222. The sergeant must know the papers of today are the ones that
//   were made before the restore.
// Covering test: test/backups-restore.test.ts.
import { useState } from 'react';
import type { RestoredFrom } from '../../../../shared/api';
import { Alert, Button } from '../../../shared/ui';
import { restoredNote } from '../model/restoreView';

/** The note; `null` when there is no mark or the user closed it. */
export function RestoredNote({ from }: { from?: RestoredFrom }) {
  const [closed, setClosed] = useState(false);
  if (!from || closed) return null;
  return (
    <Alert tone="info">
      <span>{restoredNote(from)}</span>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setClosed(true);
          window.api.restoreSeen();
        }}
      >
        Κλείσε
      </Button>
    </Alert>
  );
}
