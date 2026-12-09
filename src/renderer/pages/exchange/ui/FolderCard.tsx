// Card «Κοινός φάκελος»: the folder both offices can reach (a network folder or a USB that stays plugged in).
// Purpose: `FolderCard` shows the folder or «Δεν έχει οριστεί» and a small dialog to change it.
// Does NOT: open a folder chooser (the existing `dirChoose` is for output folders and saves other settings), so the
//   path is typed; main checks nothing now and the first send or take says if the folder cannot be used.
// Owner layer: renderer/pages/exchange. Why: Phase 1 keeps the folder as text in `org.json`.
// Covering test: test/levels-screens.test.ts.
import { useState } from 'react';
import { Button, Card, Dialog } from '../../../shared/ui';

function FolderDialog({
  folder,
  onSet,
  onClose,
}: {
  folder?: string;
  onSet: (f: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [text, setText] = useState(folder ?? '');
  const go = async (value: string) => {
    if (await onSet(value.trim())) onClose();
  };
  return (
    <Dialog
      title="Κοινός φάκελος"
      description="Ο φάκελος που βλέπουν και τα δύο γραφεία, π.χ. ένας φάκελος δικτύου."
      onClose={onClose}
      footer={
        <>
          {folder && (
            <Button variant="outline" onClick={() => go('')}>
              Βγάλε τον φάκελο
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={() => go(text)}>Αποθήκευση</Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="ex-folder">
          Διαδρομή του φακέλου
        </label>
        <input
          id="ex-folder"
          className="ui-input"
          data-autofocus=""
          placeholder="π.χ. Z:\Ανταλλαγή"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') go(text);
          }}
        />
      </div>
    </Dialog>
  );
}

/** The card; `onSet('')` removes the folder. */
export function FolderCard({ folder, onSet }: { folder?: string; onSet: (f: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  return (
    <Card
      title="Κοινός φάκελος"
      actions={
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Άλλαξε φάκελο…
        </Button>
      }
    >
      <p className="ex-folder">{folder ? <b className="num">{folder}</b> : 'Δεν έχει οριστεί'}</p>
      <span className="field__help">Με κοινό φάκελο το πακέτο γράφεται εκεί και ο άλλος το παίρνει, χωρίς USB.</span>
      {open && <FolderDialog folder={folder} onSet={onSet} onClose={() => setOpen(false)} />}
    </Card>
  );
}
