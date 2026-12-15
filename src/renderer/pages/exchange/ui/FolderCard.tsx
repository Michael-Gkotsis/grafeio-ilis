// Card «Κοινός φάκελος»: the folder both offices can reach (a network folder or a USB that stays plugged in).
// Purpose: `FolderCard` shows the folder or «Δεν έχει οριστεί», «Άλλαξε φάκελο…» (main opens the folder dialog) and «Καθάρισε».
// Does NOT: type a path, save anything or check that the folder can be used (the first send or take says so).
// Owner layer: renderer/pages/exchange. Why: Phase 1 keeps the folder as text in `org.json`, chosen with the system dialog.
// Covering test: test/levels-org.test.ts (the channel), test/ipc-contract.test.ts.
import { Button, Card } from '../../../shared/ui';
import { folderNote } from '../model/cells';

/** The card; `onPick` opens the dialog, `onClear` removes the folder. */
export function FolderCard({
  folder,
  hasChildren,
  onPick,
  onClear,
}: {
  folder?: string;
  hasChildren: boolean;
  onPick: () => void;
  onClear: () => void;
}) {
  return (
    <Card
      title="Κοινός φάκελος"
      actions={
        <>
          {folder && (
            <Button size="sm" variant="ghost" onClick={onClear}>
              Καθάρισε
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={onPick}>
            Άλλαξε φάκελο…
          </Button>
        </>
      }
    >
      <p className="ex-folder">
        {folder ? (
          <>
            <b className="num">{folder}</b> · {folderNote(hasChildren)}
          </>
        ) : (
          'Δεν έχει οριστεί'
        )}
      </p>
      <span className="field__help">Με κοινό φάκελο το πακέτο γράφεται εκεί και ο άλλος το παίρνει, χωρίς USB.</span>
    </Card>
  );
}
