// «Άνοιξε πρόσκληση γραφείου (.gid)…»: the call and the confirm, shared by the card «Επίπεδο γραφείου» and the first start.
//
// Purpose: `useDeskOpen` gives `open()` (the file dialog and the plan of `orgDeskOpen`) and `dialog` (the confirm «Ο υπολογιστής
//   γίνεται το … του …»). «Γίνε αυτό το γραφείο» calls `orgDeskOpen(true)`: main replaces the database and the app starts again.
//   `openWords` makes the three texts.
// Does NOT: change anything itself (main does, after the second call) or decide the words of the card.
// Owner layer: renderer/shared/model. Why: the card (pages) and the wizard (features) may not import each other.
// Covering test: test/levels-desks-screens.test.ts.
import { useState, type ReactNode } from 'react';
import { deskNoun } from '../../../core/org/officeWord';
import type { DeskOpenPlan } from '../../../shared/ipc/org';
import { Button, Dialog, useToast } from '../ui';

/** What the confirm says. */
export interface OpenWords {
  head: string;
  body: string;
  /** The red line, only when this PC has soldiers already. */
  warn: string | null;
}

/** The words of the confirm: the new desk and office, and the warning about the soldiers that are replaced. */
export const openWords = (plan: Pick<DeskOpenPlan, 'office' | 'desk' | 'peopleHere'>): OpenWords => ({
  head: `Ο υπολογιστής γίνεται το ${deskNoun(plan.desk.name)} του ${plan.office.name || 'γραφείου'}.`,
  body: 'Παίρνει όλα τα στοιχεία από την πρόσκληση. Η εφαρμογή θα ξεκινήσει ξανά.',
  warn:
    plan.peopleHere > 0
      ? `Αυτός ο υπολογιστής έχει ήδη ${plan.peopleHere} στρατιώτες. Θα κρατηθεί αντίγραφο και μετά θα αντικατασταθούν.`
      : null,
});

/** The confirm dialog of a desk invitation. */
export function DeskOpenConfirm({
  plan,
  busy,
  onGo,
  onClose,
}: {
  plan: DeskOpenPlan;
  busy: boolean;
  onGo: () => void;
  onClose: () => void;
}) {
  const w = openWords(plan);
  return (
    <Dialog
      title="Άνοιξε πρόσκληση γραφείου"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={busy} onClick={onGo}>
            Γίνε αυτό το γραφείο
          </Button>
        </>
      }
    >
      <p>
        <b>{w.head}</b>
      </p>
      <p>{w.body}</p>
      {w.warn && (
        <p role="alert" className="field__error">
          {w.warn}
        </p>
      )}
    </Dialog>
  );
}

/** `open()` asks for the file; `dialog` is the confirm to draw (null when none). */
export function useDeskOpen(): { open: () => Promise<void>; dialog: ReactNode } {
  const toast = useToast();
  const [plan, setPlan] = useState<DeskOpenPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const open = async () => {
    const r = await window.api.orgDeskOpen();
    if (!r) return;
    if (!r.ok) return toast({ tone: 'bad', text: r.error });
    if ('peopleHere' in r) setPlan(r);
  };
  const go = async () => {
    setBusy(true);
    try {
      const r = await window.api.orgDeskOpen(true);
      if (r && !r.ok) toast({ tone: 'bad', text: r.error });
      setPlan(null);
    } finally {
      setBusy(false);
    }
  };
  const dialog = plan ? <DeskOpenConfirm plan={plan} busy={busy} onGo={go} onClose={() => setPlan(null)} /> : null;
  return { open, dialog };
}
