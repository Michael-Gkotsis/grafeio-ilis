// The window that asks a name: the first «Αποθήκευση», «Μετονομασία», «Αντιγραφή».
//
// Purpose: `NameDialog` has one text field and a button; the name is checked with `nameProblem` (1 to 80 letters) and the
//   problem is written next to the button, not after the press.
// Does NOT: save anything (the caller runs the command with the name).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { nameProblem } from '../../../../core/analytics/saved';
import type { ShareChoice } from '../../../../core/analytics/share';
import type { ShareMode } from '../../../../core/analytics/types';
import { Button, Dialog, Segmented, Why } from '../../../shared/ui';

/** Asks a name that starts as `start`. */
export function NameDialog({
  title,
  start,
  button,
  choices = [],
  shareStart = 'mine',
  onOk,
  onClose,
}: {
  title: string;
  start: string;
  button: string;
  /** L3.9: «Ποιος τη βλέπει»; [] (a company alone) = no choice on the screen. */
  choices?: ShareChoice[];
  shareStart?: ShareMode;
  onOk: (name: string, share?: ShareMode) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(start);
  const [share, setShare] = useState<ShareMode>(shareStart);
  const problem = nameProblem(name);
  const go = () => !problem && onOk(name.trim(), choices.length ? share : undefined);
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Why text={problem} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!problem} why={problem ?? undefined} onClick={go}>
            {button}
          </Button>
        </>
      }
    >
      <input
        className="ui-input an__name"
        aria-label="Όνομα της ανάλυσης"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && go()}
      />
      {choices.length > 0 && (
        <div className="an__share">
          <span className="an__share-title">Ποιος τη βλέπει</span>
          <Segmented
            label="Ποιος τη βλέπει"
            value={share}
            items={choices.map((c) => ({ value: c.id, label: c.label }))}
            onChange={(v) => setShare(v as ShareMode)}
          />
        </div>
      )}
    </Dialog>
  );
}
