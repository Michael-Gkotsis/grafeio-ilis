// The «Νέα ΕΣΣΟ» wizard (PB.4a/4b, Michael 15/12, mockups A22-A25): a whole-window dialog of 5 steps (6 for a unit with rooms:
//   «Θάλαμοι» comes after «Ποιοι μένουν;») that archives the current ΕΣΣΟ and starts a new one.
// Purpose: `NewEssoWizard`: the step line and the body of each step; the steps are NewEssoFirst.tsx (ΕΣΣΟ),
//   NewEssoSteps.tsx (Στρατιώτες, Αρχείο τωρινής; the fast table is NewEssoFast.tsx), NewEssoStay.tsx (Ποιοι μένουν;),
//   NewEssoRooms.tsx (Θάλαμοι) and NewEssoCheck.tsx (Έλεγχος).
// Does NOT: hold state (model/useNewEsso.ts) or decide what the main process archives.
// Owner layer: renderer/pages/settings. Why: the dialog of PR 2.2 became a window; the start itself is unchanged.
// Covering test: test/pb4-esso-wizard-ui.test.ts, test/screens-dialogs-shell.test.ts (snapshot esso-NewEssoWizard).
import type { EssoInfo } from '../../../../../shared/api';
import { Alert, Dialog } from '../../../../shared/ui';
import { essoSteps } from '../../model/essoView';
import { useNewEsso } from '../../model/useNewEsso';
import type { EssoStarted } from '../../model/useEsso';
import { stepOne } from './NewEssoFirst';
import { stepFour } from './NewEssoCheck';
import { stepThree, stepTwo, wizardFooter } from './NewEssoSteps';
import { StayStep } from './NewEssoStay';
import { RoomsStep } from './NewEssoRooms';

export interface NewEssoWizardProps {
  /** What the main process knows about the archive folder and the connected Excel files. */
  info: EssoInfo;
  onClose: () => void;
  /** Called with the result once the new ΕΣΣΟ was started. */
  onDone: (r: EssoStarted) => void;
}

/** The numbered line of steps; a step already passed can be pressed to go back, the current one is bold. */
function stepsLine(steps: { label: string }[], step: number, go: (i: number) => void) {
  return (
    <ol className="essowiz__steps">
      {steps.map(({ label: l }, i) => (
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
  const steps = essoSteps(m.hasRooms);
  const id = steps[step - 1]?.id;
  return (
    <Dialog
      title={'Νέα ΕΣΣΟ · Βήμα ' + step + ' από ' + steps.length}
      description={stepsLine(steps, step, m.setStep)}
      size="full"
      onClose={busy ? () => {} : onClose}
      closeOnOverlay={false}
      footer={wizardFooter(m, onClose, steps)}
    >
      <div className="essowiz">
        {id === 'esso' && stepOne(m)}
        {id === 'men' && stepThree(m, info)}
        {id === 'stay' && <StayStep m={m} />}
        {id === 'rooms' && <RoomsStep m={m} />}
        {id === 'archive' && stepTwo(m, info)}
        {id === 'check' && stepFour(m, steps)}
        {err && (
          <Alert tone="bad">
            <span>{err}</span>
          </Alert>
        )}
      </div>
    </Dialog>
  );
}
