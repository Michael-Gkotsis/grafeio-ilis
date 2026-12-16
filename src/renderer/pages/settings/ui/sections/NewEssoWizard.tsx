// The «Νέα ΕΣΣΟ» wizard (PB.4a, Michael 15/12, mockups A22-A25): a whole-window dialog of 5 steps that archives the
//   current ΕΣΣΟ and starts a new one.
// Purpose: `NewEssoWizard`: the step line and the body of each step; the steps are NewEssoFirst.tsx (ΕΣΣΟ),
//   NewEssoSteps.tsx (Στρατιώτες, Αρχείο τωρινής), NewEssoStay.tsx (Ποιοι μένουν;) and NewEssoCheck.tsx (Έλεγχος).
// Does NOT: hold state (model/useNewEsso.ts), decide what the main process archives, or have the step «Θάλαμοι» and the
//   fast table «Γράψε τους γρήγορα» (PB.4b).
// Owner layer: renderer/pages/settings. Why: the dialog of PR 2.2 became a window; the start itself is unchanged.
// Covering test: test/pb4-esso-wizard-ui.test.ts, test/screens-dialogs-shell.test.ts (snapshot esso-NewEssoWizard).
import type { EssoInfo } from '../../../../../shared/api';
import { Alert, Dialog } from '../../../../shared/ui';
import { ESSO_STEPS } from '../../model/essoView';
import { useNewEsso } from '../../model/useNewEsso';
import type { EssoStarted } from '../../model/useEsso';
import { stepOne } from './NewEssoFirst';
import { stepFour } from './NewEssoCheck';
import { stepThree, stepTwo, wizardFooter } from './NewEssoSteps';
import { StayStep } from './NewEssoStay';

export interface NewEssoWizardProps {
  /** What the main process knows about the archive folder and the connected Excel files. */
  info: EssoInfo;
  onClose: () => void;
  /** Called with the result once the new ΕΣΣΟ was started. */
  onDone: (r: EssoStarted) => void;
}

/** The numbered line of steps; a step already passed can be pressed to go back, the current one is bold. */
function stepsLine(step: number, go: (i: number) => void) {
  return (
    <ol className="essowiz__steps">
      {ESSO_STEPS.map((l, i) => (
        <li key={l} data-state={i + 1 < step ? 'done' : i + 1 === step ? 'on' : 'todo'}>
          <button
            type="button"
            disabled={i + 1 >= step}
            aria-current={i + 1 === step ? 'step' : undefined}
            onClick={() => go(i + 1)}
          >
            {i + 1 < step ? '✓ ' : i + 1 + ' '}
            {l}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The wizard window; it cannot be closed while the start is running. */
export function NewEssoWizard({ info, onClose, onDone }: NewEssoWizardProps) {
  const m = useNewEsso(info, onDone);
  const { step, busy, err } = m;
  return (
    <Dialog
      title={'Νέα ΕΣΣΟ · Βήμα ' + step + ' από ' + ESSO_STEPS.length}
      description={stepsLine(step, m.setStep)}
      size="full"
      onClose={busy ? () => {} : onClose}
      closeOnOverlay={false}
      footer={wizardFooter(m, onClose)}
    >
      <div className="essowiz">
        {step === 1 && stepOne(m)}
        {step === 2 && stepThree(m, info)}
        {step === 3 && <StayStep m={m} />}
        {step === 4 && stepTwo(m, info)}
        {step === 5 && stepFour(m)}
        {err && (
          <Alert tone="bad">
            <span>{err}</span>
          </Alert>
        )}
      </div>
    </Dialog>
  );
}
