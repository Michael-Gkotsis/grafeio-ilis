// The question «Επαναφορά από αντίγραφο»: the day and hour of the copy, what is lost, and the two buttons.
// Purpose: `RestoreDialog` shows the question of `useRestore` for the picked copy; nothing when no copy is picked.
// Does NOT: ask main (model/useRestore.ts) or decide the words (model/restoreView.ts).
// Owner layer: renderer/features/restore-backup. Why: P-222; the same dialog for the list in Ρυθμίσεις and for the welcome
//   card (P-225).
// Covering test: test/backups-restore.test.ts.
import { Button, Dialog } from '../../../shared/ui';
import { restoreQuestion, restoreSubtitle } from '../model/restoreView';
import type { RestoreModel } from '../model/useRestore';

/** The restore question. «Επαναφορά και επανεκκίνηση» waits until main said what is lost. */
export function RestoreDialog({ m }: { m: RestoreModel }) {
  const { pick, plan, cancel, restore } = m;
  if (!pick) return null;
  return (
    <Dialog
      role="alertdialog"
      title="Επαναφορά από αντίγραφο"
      description={restoreSubtitle(pick)}
      onClose={cancel}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={cancel}>
            Άκυρο
          </Button>
          <Button
            variant="destructive"
            disabled={plan === undefined}
            data-tip="Περίμενε να μετρηθεί τι χάνεται"
            onClick={() => restore(pick)}
          >
            Επαναφορά και επανεκκίνηση
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>{plan === undefined ? 'Μετράω τι χάνεται…' : restoreQuestion(pick, plan)}</p>
    </Dialog>
  );
}
