// «Όνομα του γραφείου σου»: the small dialog that asks the own office name before an action that needs it.
// Purpose: `OwnNameDialog` saves the name through `orgSet` (main trims it and refuses empty or over `MAX_NAME`), keeps the
//   new org file in the context and calls `onSaved`. Used before «Φτιάξε πρόσκληση…» and before «Στείλε…».
// Does NOT: make the invitation or send the package (the caller continues in `onSaved`), or show the field in Ρυθμίσεις.
// Owner layer: renderer/features/org-send. Why: main refuses an empty own name (`NAME_FIRST`); the screen asks first, so
//   the refusal is only a guard.
// Covering test: test/levels-name.test.ts.
import { useRef, useState } from 'react';
import { MAX_NAME } from '../../../../core/org';
import { useOrg } from '../../../shared/model';
import { Button, Dialog, useToast } from '../../../shared/ui';

/** Asks the name of this office; «Συνέχεια» (or Enter) saves it and calls `onSaved`; a refusal of main is a toast. */
export function OwnNameDialog({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const { setOrg } = useOrg();
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef(false); // a ref, not `busy`: Enter twice before a re-render must still send one call
  const go = async () => {
    if (running.current || !name.trim()) return;
    running.current = true;
    setBusy(true);
    try {
      const r = await window.api.orgSet({ name });
      if (!r.ok) return toast({ tone: 'bad', text: r.error });
      setOrg(r.org);
      onSaved();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return (
    <Dialog
      title="Όνομα του γραφείου σου"
      description="Το γράφεις μία φορά. Το βλέπουν τα γραφεία πάνω και κάτω από εσένα."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={busy || !name.trim()} why={busy ? undefined : 'Γράψε πρώτα το όνομα'} onClick={go}>
            Συνέχεια
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="ol-own-name">
          Όνομα του γραφείου σου
        </label>
        <input
          id="ol-own-name"
          className="ui-input"
          data-autofocus=""
          maxLength={MAX_NAME}
          placeholder="π.χ. 2ος Λόχος ή 1ο Τάγμα"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') go();
          }}
        />
      </div>
    </Dialog>
  );
}
