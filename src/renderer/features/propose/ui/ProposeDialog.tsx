// «Πρόταση αλλαγής»: the dialog that sends a refused command to the desk that owns the data (L3.4).
// Purpose: `ProposeDialog` shows main's refusal and «Πήγαινε στο <όνομα>», asks «Γιατί» (required) and runs the command `propose`.
// Does NOT: judge the command (the dry run is in the command `propose`) or show the answer (widgets/proposals on «Σήμερα»).
// Owner layer: renderer/features/propose.
// Covering test: test/levels-proposals-ui.test.ts.
import { useState } from 'react';
import { MAIN_DESK, MAIN_DESK_NAME, desksOf, selfDesk } from '../../../../core/org';
import { useOrg, useStore, type ProposeAsk } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { proposeCmd, proposeIntro, proposeTitle, sendLabel, whyProblem } from '../model/words';

/** The dialog; `onClose` runs after a send and on «Άκυρο». */
export function ProposeDialog({ ask, onClose }: { ask: ProposeAsk; onClose: () => void }) {
  const { org } = useOrg();
  const store = useStore();
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const from = org
    ? { id: selfDesk(org), name: desksOf(org).find((d) => d.id === selfDesk(org))?.name ?? MAIN_DESK_NAME }
    : { id: MAIN_DESK, name: MAIN_DESK_NAME };
  const problem = whyProblem(why);
  const send = async () => {
    if (busy || problem) return;
    setBusy(true);
    try {
      if (await store.run(proposeCmd(ask, why, from))) onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={proposeTitle}
      description={proposeIntro(ask)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={busy || !!problem} why={busy ? undefined : (problem ?? undefined)} onClick={send}>
            {sendLabel(ask)}
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="pr-why">
          Γιατί
        </label>
        <textarea
          id="pr-why"
          className="ui-input"
          data-autofocus=""
          rows={3}
          maxLength={300}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
        />
      </div>
    </Dialog>
  );
}
