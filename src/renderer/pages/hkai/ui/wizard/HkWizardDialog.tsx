// The window «Οδηγός ΗΚΑΙ» (ΗΚΑΛ in a Λόχος): five steps, the questions at the left, the paper at the right.
//
// Purpose: `HkWizardDialog` (mockups A11-A15): a full-window dialog with the line of steps, «‹ Πίσω», «Παράλειψη (όπως
//   είναι)» (steps 2 and 4), «Επόμενο ›» and «Τέλος ›». The steps show the cards that exist today; nothing waits for
//   «Τέλος»: every card saves at once with its own command.
// Does NOT: add a setting, write a file (the paper is the preview) or open by itself (HkWizardHost does, by the route
//   param `hkwiz`).
// Owner layer: renderer/pages/hkai. Why: PB.2a (Michael 15/12). Loaded on demand, so the ΗΚΑΙ screen does not grow.
// Covering test: test/pb2-hk-wizard-ui.test.ts, test/pb2-hk-wizard.test.ts.
import { useMemo, useState } from 'react';
import type { FormPv } from '../../../../../shared/api';
import { hkaiLeavesClosed } from '../../../../../shared/hkaiText';
import { hkaiCounts } from '../../../../../shared/rules';
import { HK } from '../../../../../shared/unit';
import { useHeadPick } from '../../../../entities/doc-head';
import { Button, Dialog } from '../../../../shared/ui';
import { useHkSigs } from '../../model/useHkSigs';
import { useHkWizard } from '../../model/useHkWizard';
import { WIZ_LAST, WIZ_STEPS, wizardChecks, wizardQuestion, wizardSheet, wizardTitle } from '../../model/wizard';
import { StepBack } from './StepBack';
import { StepHead } from './StepHead';
import { StepPaper } from './StepPaper';
import { StepRows } from './StepRows';
import { StepTest } from './StepTest';
import { WizPaper } from './WizPaper';

/** The line of the five steps: done ones with ✓, the one now marked; any step can be pressed. */
function StepLine({ step, onGo }: { step: number; onGo: (i: number) => void }) {
  return (
    <ol className="hkwiz__steps">
      {WIZ_STEPS.map((s, i) => (
        <li key={s.id} className="hkwiz__stepitem" data-state={i < step ? 'done' : i === step ? 'on' : 'todo'}>
          <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => onGo(i)}>
            {i < step ? '✓ ' : i + 1 + ' '}
            {s.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Props of `HkWizardDialog`: `first` = the step it opens on (0-based), `onClose` = «Τέλος» and ✕. */
export interface HkWizardDialogProps {
  first?: number;
  onClose: () => void;
}

/** The window. */
export function HkWizardDialog({ first = 0, onClose }: HkWizardDialogProps) {
  const m = useHkWizard(first);
  const { state, step, date } = m;
  const sg = useHkSigs();
  // signatures are the one part with a «Αποθήκευση»: a change is saved when the user leaves the step, never lost
  const go = async (i: number) => {
    if (sg.changed && !(await sg.save())) return;
    m.go(i);
  };
  const close = async () => {
    if (sg.changed && !(await sg.save())) return;
    onClose();
  };
  const hp = useHeadPick('hkai');
  const [warnings, setWarnings] = useState<string[]>([]);
  const h = useMemo(() => hkaiCounts(state, date), [state, date]);
  const checks = wizardChecks({
    state,
    h,
    noCol: h.noCol,
    hk: HK(),
    leavesClosed: hkaiLeavesClosed(state, date),
    warnings,
  });
  const id = WIZ_STEPS[step].id;
  const body =
    id === 'paper' ? (
      <StepPaper m={m} />
    ) : id === 'rows' ? (
      <StepRows />
    ) : id === 'head' ? (
      <StepHead headPick={hp.node} sg={sg} />
    ) : id === 'back' ? (
      <StepBack />
    ) : (
      <StepTest date={date} checks={checks} onDate={m.setDate} onStep={go} />
    );
  return (
    <Dialog
      title={wizardTitle(step, HK())}
      size="full"
      dirty={false}
      onClose={close}
      footer={
        <>
          {step > 0 && (
            <Button variant="outline" onClick={() => go(step - 1)}>
              ‹ Πίσω
            </Button>
          )}
          <span className="hkwiz__sp" />
          {(id === 'rows' || id === 'back') && (
            <Button variant="ghost" onClick={() => go(step + 1)}>
              Παράλειψη (όπως είναι)
            </Button>
          )}
          {step === WIZ_LAST ? (
            <Button onClick={close}>Τέλος ›</Button>
          ) : (
            <Button onClick={() => go(step + 1)}>Επόμενο ›</Button>
          )}
        </>
      }
    >
      <div className="hkwiz">
        <StepLine step={step} onGo={go} />
        <div className="hkwiz__q">{wizardQuestion(id, HK())}</div>
        <div className="hkwiz__cols">
          <div className="hkwiz__left">{body}</div>
          <WizPaper
            date={date}
            headId={hp.headId}
            sheet={wizardSheet(id)}
            onLoad={(pv: FormPv) => setWarnings(pv.warnings)}
          />
        </div>
      </div>
    </Dialog>
  );
}
