// The window that asks a name: the first «Αποθήκευση», «Μετονομασία», «Αντιγραφή».
//
// Purpose: `NameDialog` has one text field and a button; the name is checked with `nameProblem` (1 to 80 letters) and the
//   problem is written next to the button, not after the press.
// Does NOT: save anything (the caller runs the command with the name).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { nameProblem } from '../../../../core/analytics/saved';
import { Button, Dialog, Why } from '../../../shared/ui';

/** Asks a name that starts as `start`. */
export function NameDialog({
  title,
  start,
  button,
  onOk,
  onClose,
}: {
  title: string;
  start: string;
  button: string;
  onOk: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(start);
  const problem = nameProblem(name);
  const go = () => !problem && onOk(name.trim());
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
    </Dialog>
  );
}
