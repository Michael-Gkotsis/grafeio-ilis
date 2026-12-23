// The wizard «Πρώτο άνοιγμα»: a full-window dialog with a line of up to 8 steps, «‹ Πίσω» / «Επόμενο ›», «Τέλος ›» and the links after it.
//
// Purpose: `FirstStartDialog` (mockups A1-A9). Nothing is saved before «Τέλος»; «×» or Esc closes it with nothing saved.
// Does NOT: decide when it opens (app/FirstStartProvider.tsx) or save (model/useWizard.ts runs the command `firstSetup`).
// Owner layer: renderer/features/first-start. Why: PB.1a, Michael 15/12. The restore button comes from the app layer (`bring`),
//   because a feature may not import another feature.
// Left out for PB.1b / PB.4: see model/draft.ts.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { ReactNode } from 'react';
import { Button, Dialog } from '../../../shared/ui';
import type { STEPS } from '../model/draft';
import { STEP_Q } from '../model/texts';
import { useWizard, type WizardModel } from '../model/useWizard';
import { StepCheck } from './StepCheck';
import { StepHeads } from './StepHeads';
import { StepJob } from './StepJob';
import { StepKind } from './StepKind';
import { StepMode } from './StepMode';
import { StepName } from './StepName';
import { StepNext } from './StepNext';
import { StepOffice } from './StepOffice';
import { StepRooms } from './StepRooms';

interface StepLineProps {
  steps: readonly (typeof STEPS)[number][];
  step: number;
  onGo: (i: number) => void;
}

/** The line of the steps that will come: done ones with ✓, the current one marked. */
export function StepLine({ steps, step, onGo }: StepLineProps) {
  return (
    <ol className="fs-steps">
      {steps.map((s, i) => (
        <li key={s.id} className="fs-steps__item" data-state={i < step ? 'done' : i === step ? 'on' : 'todo'}>
          <button
            type="button"
            disabled={i > step}
            aria-current={i === step ? 'step' : undefined}
            onClick={() => onGo(i)}
          >
            {i < step ? '✓ ' : i + 1 + ' '}
            {s.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The body of the current step. */
export function StepBody({ m, bring }: { m: WizardModel; bring?: ReactNode }) {
  if (m.id === 'job') return <StepJob m={m} bring={bring} />;
  if (m.id === 'mode') return <StepMode m={m} />;
  if (m.id === 'office') return <StepOffice m={m} />;
  if (m.id === 'kind') return <StepKind m={m} />;
  if (m.id === 'name') return <StepName m={m} />;
  if (m.id === 'heads') return <StepHeads m={m} />;
  if (m.id === 'rooms') return <StepRooms m={m} />;
  return <StepCheck m={m} />;
}

/** Props of `FirstStartDialog`. */
export interface FirstStartDialogProps {
  onClose: () => void;
  /** The button «Άλλαξες υπολογιστή; Φέρε τα δεδομένα από αντίγραφο…» (made by the app layer). */
  bring?: ReactNode;
}

/** The window. */
export function FirstStartDialog({ onClose, bring }: FirstStartDialogProps) {
  const m = useWizard();
  if (m.done) {
    return (
      <Dialog
        title="Πρώτο άνοιγμα · Έτοιμο"
        size="full"
        dirty={false}
        onClose={onClose}
        footer={<Button onClick={onClose}>Κλείσε</Button>}
      >
        <StepNext d={m.d} onClose={onClose} />
      </Dialog>
    );
  }
  return (
    <Dialog
      title={'Πρώτο άνοιγμα · Βήμα ' + (m.step + 1) + ' από ' + m.steps.length}
      size="full"
      dirty={false}
      onClose={onClose}
      footer={
        <>
          {m.step > 0 && (
            <Button variant="outline" onClick={m.back}>
              ‹ Πίσω
            </Button>
          )}
          <span className="fs-foot__sp" />
          {m.id === 'heads' && (
            <Button variant="ghost" onClick={m.skipHeads}>
              Παράλειψη (μένει «Όπως σήμερα»)
            </Button>
          )}
          {m.id === 'rooms' && (
            <Button variant="ghost" onClick={m.skipRooms}>
              Παράλειψη (χωρίς θαλάμους)
            </Button>
          )}
          {m.last ? (
            <Button onClick={m.finish}>Τέλος ›</Button>
          ) : (
            <Button onClick={m.next} disabled={!!m.problem} why={m.problem ?? undefined}>
              Επόμενο ›
            </Button>
          )}
        </>
      }
    >
      <div className="fs">
        <StepLine steps={m.steps} step={m.step} onGo={m.goTo} />
        <div className="fs-q">{STEP_Q[m.id]}</div>
        <StepBody m={m} bring={bring} />
      </div>
    </Dialog>
  );
}
