// The dialogs of the answer page: a name (save, rename, copy) or the question before a delete.
//
// Purpose: `Asks` shows `NameDialog` for «Αποθήκευση», «Μετονομασία», «Αντιγραφή» and the delete question of a kept analysis.
// Does NOT: run the commands (useKept.ts does).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { Button, Dialog } from '../../../shared/ui';
import type { KeptModel } from '../model/useKept';
import { NameDialog } from './NameDialog';

const NAME_ASK = {
  save: ['Αποθήκευση ανάλυσης', 'Αποθήκευση'],
  rename: ['Μετονομασία ανάλυσης', 'Μετονομασία'],
  copy: ['Αντιγραφή ανάλυσης', 'Αντιγραφή'],
} as const;

/** The dialogs the page opens. */
export function Asks({ k }: { k: KeptModel }) {
  const { ask } = k;
  if (ask === 'save' || ask === 'rename' || ask === 'copy')
    return (
      <NameDialog
        title={NAME_ASK[ask][0]}
        button={NAME_ASK[ask][1]}
        start={k.nameStart}
        choices={ask === 'copy' ? [] : k.view.choices}
        shareStart={k.shareStart}
        onOk={k.confirm}
        onClose={() => k.setAsk(null)}
      />
    );
  if (ask !== 'delete') return null;
  return (
    <Dialog
      role="alertdialog"
      title={'Διαγραφή: ' + (k.current?.name ?? '')}
      description="Η ανάλυση θα διαγραφεί από τη λίστα σου. Μπορείς να την πάρεις πίσω με «Αναίρεση»."
      onClose={() => k.setAsk(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => k.setAsk(null)}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={k.remove}>
            Διαγραφή
          </Button>
        </>
      }
    />
  );
}
