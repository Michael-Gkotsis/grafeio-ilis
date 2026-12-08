// The «Νέα υπηρεσία» dialog.
// Purpose: `AddBlockDialog` adds a service block to a ΦΡΟΥΡΑ form in 4 steps with a review (`BlockSteps`, UX v2 step 4).
// Does NOT: edit an existing block (`EditBlockDialog` does) or pick the form (the caller passes `phase`).
// Owner layer: renderer/features/duty-blocks. Why: moved verbatim from screens/guard.ts (Phase 6, Ρυθμίσεις S3);
//   the «Υπηρεσίες» screen and Ρυθμίσεις › Υπηρεσίες both open it.
// Covering test: test/status-fix.test.ts, test/ux-names.test.ts, test/screens-dialogs-forms.test.ts.
import { useState } from 'react';
import { blocksOf, phaseName, type Phase } from '../../../../shared/domain';
import { useNav, useStore } from '../../../shared/model';
import { Button, Dialog, Why, useDirty, useToast } from '../../../shared/ui';
import { FROM_DEFAULT, NEW_STEPS, fromDayOf, fromWhy, stepWhy, type StepKey, type WhenPick } from '../model/steps';
import { useBlockForm } from '../model/useBlockForm';
import { addedToastText } from '../model/view';
import { BlockSteps } from './BlockSteps';

/** Props of `AddBlockDialog`. */
export interface AddBlockDialogProps {
  onClose: () => void;
  /** The form to add to; default: the ΦΡΟΥΡΑ in force. */
  phase?: Phase;
}

/** «Νέα υπηρεσία»: the toast says where the service shows, and offers «Άνοιξε» when it was added inactive. */
export function AddBlockDialog({ onClose, phase: ph }: AddBlockDialogProps) {
  const { state, run, today, tomorrow } = useStore();
  const toast = useToast();
  const nav = useNav();
  const phase: Phase = ph || state.settings.phase || 'sven';
  const now = phase === (state.settings.phase || 'sven');
  const form = useBlockForm(undefined, phase);
  const { f } = form;
  const [step, setStep] = useState<StepKey>('name');
  const [when, setWhen] = useState<WhenPick>(FROM_DEFAULT); // «Από πότε;»: a new service starts tomorrow (P-177)
  const from = fromDayOf(when, today, tomorrow);
  const why = form.why || fromWhy(when);
  const at = NEW_STEPS.findIndex(([k]) => k === step);
  const nextWhy = stepWhy(step, f);
  const dirty = useDirty([f]);
  const save = async () => {
    const c = form.cmd();
    if (await run(c.t === 'addBlock' && from ? { ...c, from } : c, false)) {
      onClose();
      toast({
        text: addedToastText(f, now, phaseName(state.settings, phase), from),
        ...(!f.active
          ? { actions: [{ label: 'Άνοιξε', fn: () => nav.go('templates', { tab: 'duty', dsub: 'blocks' }) }] }
          : {}),
      });
    }
  };
  return (
    <Dialog
      title="Νέα υπηρεσία"
      description={
        'Στη ΦΡΟΥΡΑ ' +
        phaseName(state.settings, phase) +
        '. Βγαίνει στο Excel σε δικό της πίνακα κάτω από τα μαγειρεία.'
      }
      onClose={onClose}
      dirty={dirty && 'Η υπηρεσία δεν προστέθηκε. Αν κλείσεις, χάνεται.'}
      footer={
        <>
          <Why text={step === 'review' ? why : nextWhy} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          {at > 0 && (
            <Button variant="outline" onClick={() => setStep(NEW_STEPS[at - 1][0])}>
              ‹ Πίσω
            </Button>
          )}
          {step === 'review' ? (
            <Button disabled={!!why} why={why} onClick={save}>
              Προσθήκη
            </Button>
          ) : (
            <Button disabled={!!nextWhy} why={nextWhy} onClick={() => setStep(NEW_STEPS[at + 1][0])}>
              Επόμενο ›
            </Button>
          )}
        </>
      }
    >
      <BlockSteps
        form={form}
        id="nb"
        step={step}
        onStep={setStep}
        others={blocksOf(state.settings, phase).filter((x) => x.kind !== 'ly' && x.who !== 'cadre')}
        phaseLabel={phaseName(state.settings, phase)}
        when={when}
        onWhen={setWhen}
        from={from}
        tomorrow={tomorrow}
      />
    </Dialog>
  );
}
