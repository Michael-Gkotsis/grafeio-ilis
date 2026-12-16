// The dialog «Πρόσκληση γραφείου…»: the name of the new desk and the areas it changes.
//
// Purpose: `DeskInviteDialog` calls `orgDeskInvite(name, areas)` (a save dialog of main; the file `.gid` holds the full database once),
//   keeps the new org file and says «Η πρόσκληση γράφτηκε: <file>». An own office with no name asks the name first (`OwnNameDialog`).
// Does NOT: write the file (main does) or change the areas of an existing desk (`DeskEditDialog`).
// Owner layer: renderer/pages/settings. Why: L3.1b, mockup 2. Words and rules are in model/deskView.ts.
// Covering test: test/levels-desks-screens.test.ts.
import { useState } from 'react';
import { MAX_NAME, type DeskArea, type OrgFile } from '../../../../../core/org';
import { OwnNameDialog } from '../../../../features/org-send';
import { Button, Dialog, useToast } from '../../../../shared/ui';
import { INVITE_NOTE, inviteDone, ownerNote, toggleArea } from '../../model/deskView';
import { DeskAreaTicks } from './DeskAreaTicks';

/** Asks the name and the areas; «Αποθήκευση πρόσκλησης…» opens the save dialog of main. */
export function DeskInviteDialog({
  org,
  onDone,
  onClose,
}: {
  org: OrgFile;
  onDone: (org: OrgFile) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [areas, setAreas] = useState<DeskArea[]>([]);
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState(!org.self.name);
  const go = async () => {
    setBusy(true);
    try {
      const r = await window.api.orgDeskInvite(name.trim(), areas);
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', text: r.error });
      onDone(r.org);
      toast({ tone: 'ok', text: inviteDone(r.file) });
      onClose();
    } finally {
      setBusy(false);
    }
  };
  if (naming) return <OwnNameDialog onSaved={() => setNaming(false)} onClose={onClose} />;
  return (
    <Dialog
      title="Πρόσκληση γραφείου"
      description={INVITE_NOTE}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={busy || !name.trim()} why={name.trim() ? undefined : 'Γράψε πρώτα το όνομα'} onClick={go}>
            Αποθήκευση πρόσκλησης…
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="dk-name">
          Όνομα του γραφείου
        </label>
        <input
          id="dk-name"
          className="ui-input"
          data-autofocus=""
          maxLength={MAX_NAME}
          placeholder="π.χ. 3ο Γραφείο"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <DeskAreaTicks
        title="Τι αλλάζει αυτό το γραφείο;"
        areas={areas}
        note={(a) => ownerNote(org, a)}
        onToggle={(a) => setAreas(toggleArea(areas, a))}
      />
    </Dialog>
  );
}
