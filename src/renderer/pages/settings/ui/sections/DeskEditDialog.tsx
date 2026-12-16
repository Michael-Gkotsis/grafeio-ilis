// The dialog «Άλλαξε» of one desk: its name, its areas, and «Βγάλε αυτό το γραφείο…».
//
// Purpose: `DeskEditDialog` calls `orgDeskSet` (rename, areas, remove). The main desk can only be renamed: it shows «Έχει ό,τι δεν έχουν τα
//   άλλα γραφεία.» in place of the ticks. Removing asks first; the areas go back to the main desk.
// Does NOT: make an invitation (`DeskInviteDialog`) or decide who may do it (main refuses; the card shows the button only on the main desk).
// Owner layer: renderer/pages/settings. Why: L3.1b, mockup 2. Refusals of main are shown as they are.
// Covering test: test/levels-desks-screens.test.ts.
import { useState } from 'react';
import { MAX_NAME, MAIN_DESK, ownedBy, type DeskArea, type OrgFile } from '../../../../../core/org';
import type { DeskOp } from '../../../../../shared/ipc/org';
import { Button, Dialog, useToast } from '../../../../shared/ui';
import { MAIN_HAS, REMOVE_ASK, ownerNote, toggleArea } from '../../model/deskView';
import { DeskAreaTicks } from './DeskAreaTicks';

/** The dialog of one desk (`id`); `onDone` gets the new org file. */
export function DeskEditDialog({
  org,
  id,
  name: first,
  onDone,
  onClose,
}: {
  org: OrgFile;
  id: string;
  name: string;
  onDone: (org: OrgFile) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const isMain = id === MAIN_DESK;
  const [name, setName] = useState(first);
  const [areas, setAreas] = useState<DeskArea[]>(ownedBy(org, id));
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (ops: DeskOp[]) => {
    setBusy(true);
    try {
      let next = org;
      for (const op of ops) {
        const r = await window.api.orgDeskSet(op);
        if (!r.ok) return toast({ tone: 'bad', text: r.error });
        next = r.org;
      }
      onDone(next);
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const save = () => {
    const ops: DeskOp[] = [];
    if (name.trim() !== first) ops.push({ op: 'rename', id, name });
    if (!isMain && areas.join() !== ownedBy(org, id).join()) ops.push({ op: 'areas', id, areas });
    return ops.length ? run(ops) : onClose();
  };
  if (asking)
    return (
      <Dialog
        title={'Βγάλε το γραφείο «' + first + '»'}
        description={REMOVE_ASK}
        onClose={() => setAsking(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setAsking(false)}>
              Άκυρο
            </Button>
            <Button variant="destructive" disabled={busy} onClick={() => run([{ op: 'remove', id }])}>
              Βγάλε το γραφείο
            </Button>
          </>
        }
      />
    );
  return (
    <Dialog
      title={'Γραφείο «' + first + '»'}
      onClose={onClose}
      footer={
        <>
          {!isMain && (
            <Button variant="destructive" onClick={() => setAsking(true)}>
              Βγάλε αυτό το γραφείο…
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={busy || !name.trim()} why={name.trim() ? undefined : 'Γράψε πρώτα το όνομα'} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="dk-edit-name">
          Όνομα του γραφείου
        </label>
        <input
          id="dk-edit-name"
          className="ui-input"
          data-autofocus=""
          maxLength={MAX_NAME}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {isMain ? (
        <p className="field__help">{MAIN_HAS}</p>
      ) : (
        <DeskAreaTicks
          title="Τι αλλάζει αυτό το γραφείο;"
          areas={areas}
          note={(a) => ownerNote(org, a, id)}
          onToggle={(a) => setAreas(toggleArea(areas, a))}
        />
      )}
    </Dialog>
  );
}
