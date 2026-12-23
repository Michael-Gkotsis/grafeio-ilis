// The wizard «Τέλος ΕΣΣΟ…» (PD.2d, Michael 15/12, mockup A28): a whole-window dialog of 3 steps for a hosted series.
// Purpose: `EssoEndWizard`: the step line, the body of each step and the footer; the red button runs ONE command.
// Does NOT: hold state (model/useEssoEnd.ts), decide a word (model/essoEnd.ts) or move a man (command `leaveStrength` with `esso`).
// Owner layer: renderer/pages/settings. Why: the men of a series left one by one, or all together with no stayers.
// Covering test: test/pd2d-screen.test.ts.
import type { GuestEsso } from '../../../../../core/model/documents';
import { guestWord } from '../../../../../core/esso/guests';
import { Button, Dialog, Why } from '../../../../shared/ui';
import { endButton, endSteps } from '../../model/essoEnd';
import { useEssoEnd } from '../../model/useEssoEnd';
import { CheckPart, StayPart, WhenPart } from './EssoEndSteps';

/** Props of the wizard. */
export interface EssoEndWizardProps {
  g: GuestEsso;
  onClose: () => void;
}

/** The step line: a step already passed can be pressed to go back. */
function stepLine(labels: { label: string }[], step: number, go: (i: 1 | 2 | 3) => void) {
  return (
    <ol className="essowiz__steps">
      {labels.map(({ label }, i) => (
        <li key={label} data-state={i + 1 < step ? 'done' : i + 1 === step ? 'on' : 'todo'}>
          <button
            type="button"
            disabled={i + 1 >= step}
            aria-current={i + 1 === step ? 'step' : undefined}
            onClick={() => go((i + 1) as 1 | 2 | 3)}
          >
            {i + 1 < step ? '✓ ' : i + 1 + ' '}
            {label}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The window. Nothing is saved before the red button of step 3. */
export function EssoEndWizard({ g, onClose }: EssoEndWizardProps) {
  const m = useEssoEnd(g, onClose);
  const { d, set } = m;
  const go = (step: 1 | 2 | 3) => set({ step });
  const footer = (
    <>
      {d.step === 3 && <Why text={m.miss} />}
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      {d.step > 1 && (
        <Button variant="outline" onClick={() => go((d.step - 1) as 1 | 2)}>
          ‹ Πίσω
        </Button>
      )}
      {d.step < 3 ? (
        <Button onClick={() => go((d.step + 1) as 2 | 3)}>Συνέχεια ›</Button>
      ) : (
        <Button variant="destructive" disabled={!!m.miss || m.busy} why={m.miss} onClick={m.save}>
          {endButton(d.on)}
        </Button>
      )}
    </>
  );
  return (
    <Dialog
      title={'Τέλος ' + guestWord(g) + ' · Βήμα ' + d.step + ' από 3'}
      description={stepLine(endSteps(m.state.settings), d.step, go)}
      size="full"
      onClose={onClose}
      closeOnOverlay={false}
      footer={footer}
    >
      <div className="essowiz essoend">
        {d.step === 1 && <StayPart m={m} />}
        {d.step === 2 && <WhenPart m={m} />}
        {d.step === 3 && <CheckPart m={m} go={(s) => go(s)} />}
      </div>
    </Dialog>
  );
}
