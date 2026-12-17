// «Στείλε…»: where the package goes (USB, a file, the shared folder).
// Purpose: `SendDialog`, one button per place; the shared folder only when one is set. With no own name it asks the name first.
// Does NOT: write the package (model/useSendPack.ts) or choose the folder (main opens its own dialog).
// Owner layer: renderer/features/org-send. Why: the table of «Ανταλλαγή» and the card of «Σήμερα» ask the same question.
// Covering test: test/levels-screens.test.ts.
import type { OrgFile } from '../../../../core/org';
import type { PackPlace } from '../../../../shared/ipc/org';
import { useState } from 'react';
import { Button, Dialog, Switch } from '../../../shared/ui';
import { useSendPack } from '../model/useSendPack';
import { OwnNameDialog } from './OwnNameDialog';

/** The three places; the third needs `org.folder`. */
export function sendPlaces(org: OrgFile): { place: PackPlace; label: string; help: string }[] {
  return [
    {
      place: 'usb',
      label: 'Σε USB',
      help: 'Διαλέγεις το USB. Το πακέτο μπαίνει στον φάκελο «Γραφείο Λοχία - Ανταλλαγή».',
    },
    { place: 'file', label: 'Σε αρχείο…', help: 'Διαλέγεις φάκελο και το πακέτο γράφεται εκεί.' },
    ...(org.folder
      ? [{ place: 'folder' as const, label: 'Στον κοινό φάκελο', help: 'Γράφεται στον φάκελο ' + org.folder }]
      : []),
  ];
}

/**
 * Asks where the package goes, sends it, and closes when it was written. An office with no name of its own is asked
 * for it first (`OwnNameDialog`); `org` comes from the context, so the places show as soon as the name is saved.
 */
export function SendDialog({ org, onClose }: { org: OrgFile; onClose: () => void }) {
  const { send, busy } = useSendPack();
  const [asExcel, setAsExcel] = useState(false); // screen state only: every send starts as a normal package
  const to = org.parent?.name || 'το γραφείο πάνω από εσένα';
  if (!org.self.name) return <OwnNameDialog onSaved={() => {}} onClose={onClose} />;
  return (
    <Dialog
      title="Στείλε το πακέτο"
      description={'Το πακέτο έχει τα στοιχεία του γραφείου σου για ' + to + '.'}
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Άκυρο
        </Button>
      }
    >
      <div className="org-send">
        <div className="org-send__row">
          <Switch checked={asExcel} onChange={setAsExcel} label="Στείλε ως Excel (για γραφείο χωρίς εφαρμογή)">
            Στείλε ως Excel (για γραφείο χωρίς εφαρμογή)
          </Switch>
          <small className="field__help">
            Το Excel έχει τα νούμερα για να τα διαβάσει όποιος δεν έχει την εφαρμογή. Ένα γραφείο με την εφαρμογή το
            παίρνει όπως ένα πακέτο.
          </small>
        </div>
        {sendPlaces(org).map((p) => (
          <div key={p.place} className="org-send__row">
            <Button
              disabled={busy}
              onClick={async () => {
                if (await send(p.place, asExcel)) onClose();
              }}
            >
              {p.label}
            </Button>
            <small className="field__help">{p.help}</small>
          </div>
        ))}
      </div>
    </Dialog>
  );
}
