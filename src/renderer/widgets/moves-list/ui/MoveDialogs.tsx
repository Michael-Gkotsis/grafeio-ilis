// The two small dialogs of the tab «Κινήσεις»: who a new move is for, and the end of a secondment.
// Purpose: `NewMoveDialog` (a person picker, then the SAME `MoveDialog` the soldier card opens) and `EndMoveDialog`
//   («Επιστροφή…» of a secondment: the existing command `endStatus`, from today).
// Does NOT: add a command (`addMove` and `endStatus` already exist) or decide which rows have a button.
// Owner layer: renderer/widgets/moves-list. Why: a secondment declared without a move has no return in `MoveDialog`.
// Covering test: test/pr232-moves-tab.test.ts.
import { useState } from 'react';
import { dm } from '../../../../shared/dates';
import { PersonPicker } from '../../../entities/person';
import { MoveDialog } from '../../../features/unit-moves';
import { useStore } from '../../../shared/model';
import { Button, Dialog, useToast } from '../../../shared/ui';
import type { MoveItem } from '../model/view';

/** «+ Νέα κίνηση»: pick the soldier, then the move window of his card. */
export function NewMoveDialog({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  const [pid, setPid] = useState<number | null>(null);
  const p = state.people.find((x) => x.id === pid);
  if (p) return <MoveDialog p={p} onClose={onClose} />;
  return (
    <Dialog
      title="Νέα κίνηση"
      description="Ποιος;"
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Άκυρο
        </Button>
      }
    >
      <PersonPicker id="mv-who" autoFocus={true} onChange={setPid} />
    </Dialog>
  );
}

/** «Επιστροφή…» of a secondment: it ends from today and he is back in the duties. */
export function EndMoveDialog({ name, item, onClose }: { name: string; item: MoveItem; onClose: () => void }) {
  const { run, undoMark } = useStore();
  const toast = useToast();
  const text = item.word + ' του ' + name + ' · από ' + dm(item.from);
  const end = async () => {
    if (!(await run({ t: 'endStatus', id: item.sid! }, false))) return;
    onClose();
    toast({ text: text + ': τέλος από σήμερα', actions: [undoMark()] });
  };
  return (
    <Dialog
      role="alertdialog"
      title="Επιστροφή;"
      description={text}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={onClose}>
            Όχι
          </Button>
          <Button onClick={end}>Ναι, γύρισε από σήμερα</Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>Αν πατήσεις «Ναι», η απόσπαση σταματά τώρα και ξαναμπαίνει σε υπηρεσίες.</p>
    </Dialog>
  );
}
