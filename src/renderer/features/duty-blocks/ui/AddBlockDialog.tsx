// The «Νέα υπηρεσία» dialog.
// Purpose: `AddBlockDialog` adds a service block to a ΦΡΟΥΡΑ form in 4 steps with a review (`BlockSteps`, UX v2 step 4) and the optional step «Στο χαρτί» (PC.4a).
// Does NOT: edit an existing block (`EditBlockDialog` does) or pick the form (the caller passes `phase`).
// Owner layer: renderer/features/duty-blocks. Why: moved verbatim from screens/guard.ts (Phase 6, Ρυθμίσεις S3);
//   the «Υπηρεσίες» screen and Ρυθμίσεις › Υπηρεσίες both open it.
// Covering test: test/status-fix.test.ts, test/ux-names.test.ts, test/screens-dialogs-forms.test.ts.
import { useState } from 'react';
import { blocksOf, phaseName, type Phase } from '../../../../shared/domain';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Why, useDirty } from '../../../shared/ui';
import { FROM_DEFAULT, fromDayOf, fromWhy, stepsOf, stepWhy, type StepKey, type WhenPick } from '../model/steps';
import { SKIP_NOTE } from '../model/place';
import { usePlace } from '../model/usePlace';
import { useSaveNew } from '../model/useSaveNew';
import { useBlockForm } from '../model/useBlockForm';
import { BlockSteps } from './BlockSteps';

/** Props of `AddBlockDialog`. */
export interface AddBlockDialogProps {
  onClose: () => void;
  /** The form to add to; default: the ΦΡΟΥΡΑ in force. */
  phase?: Phase;
}

/** «Νέα υπηρεσία»: the toast says where the service shows, and offers «Άνοιξε» when it was added inactive. */
export function AddBlockDialog({ onClose, phase: ph }: AddBlockDialogProps) {
  const { state, today, tomorrow } = useStore();
  const phase: Phase = ph || state.settings.phase || 'sven';
  const form = useBlockForm(undefined, phase);
  const place = usePlace(phase);
  const steps = stepsOf(true);
  const { f } = form;
  const [step, setStep] = useState<StepKey>('name');
  const [when, setWhen] = useState<WhenPick>(FROM_DEFAULT); // «Από πότε;»: a new service starts tomorrow (P-177)
  const from = fromDayOf(when, today, tomorrow);
  const why = form.why || fromWhy(when);
  const at = steps.findIndex(([k]) => k === step);
  const nextWhy = stepWhy(step, f);
  const dirty = useDirty([f]);
  const save = useSaveNew({ form, place, phase, from, onClose });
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
            <Button variant="outline" onClick={() => setStep(steps[at - 1][0])}>
              ‹ Πίσω
            </Button>
          )}
          {step === 'place' && (
            <Button
              variant="outline"
              title={SKIP_NOTE}
              onClick={() => {
                place.skip();
                setStep('review');
              }}
            >
              Παράλειψη
            </Button>
          )}
          {step === 'review' ? (
            <Button disabled={!!why} why={why} onClick={save}>
              Προσθήκη
            </Button>
          ) : (
            <Button disabled={!!nextWhy} why={nextWhy} onClick={() => setStep(steps[at + 1][0])}>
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
        place={place}
      />
    </Dialog>
  );
}
