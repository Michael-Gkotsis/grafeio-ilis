// The window «Νέα ΗΚΑΙ» (ΗΚΑΛ / ΗΚΑΠ / own word): five steps, the questions at the left, the picture of the paper at the right.
//
// Purpose: `NewHkDialog` (mockups C15–C17): a full-window dialog with the step line, «‹ Πίσω», «Επόμενο ›» and, at the last step,
//   «Φτιάξε την ΗΚΑΙ» (ONE `repBuild` and ONE `setSettings`; the new form then opens on «Έντυπα»). Nothing is saved before it.
// Does NOT: hold state (model/useNewHk.ts), count (core/hkai) or open by itself (NewHkHost does, by the route param `hknew`).
// Owner layer: renderer/pages/hkai. Why: PC.6d2 (Michael 15/12). Loaded on demand, so the ΗΚΑΙ screen does not grow.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { DOW_FULL, dmy, parseD } from '../../../../../shared/dates';
import { upper } from '../../../../../core/lib/text';
import { Button, Dialog } from '../../../../shared/ui';
import { NEW_LAST, NEW_STEPS, editTitle, newQuestion, newTitle } from '../../model/newHk';
import { useNewHk, type NewHk } from '../../model/useNewHk';
import { NewHkPaper } from './NewHkPaper';
import { StepCheck } from './StepCheck';
import { StepCols } from './StepCols';
import { StepRows } from './StepRows';
import { StepStart } from './StepStart';
import { StepTotals } from './StepTotals';

/** The step line: done steps with ✓, the one now marked; any step can be pressed. */
function StepLine({ step, onGo }: { step: number; onGo: (i: number) => void }) {
  return (
    <ol className="hknew__steps">
      {NEW_STEPS.map((s, i) => (
        <li key={s.id} className="hknew__stepitem" data-state={i < step ? 'done' : i === step ? 'on' : 'todo'}>
          <button
            type="button"
            className="hknew__stepbtn"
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

function Body({ id, m }: { id: string; m: NewHk }) {
  if (id === 'start') return <StepStart m={m} />;
  if (id === 'cols') return <StepCols m={m} />;
  if (id === 'rows') return <StepRows m={m} />;
  if (id === 'totals') return <StepTotals m={m} />;
  return <StepCheck m={m} />;
}

/** The window; `onClose` = «✕» and after the save; `edit` = the id of the form to change. */
export function NewHkDialog({ onClose, edit }: { onClose: () => void; edit?: string }) {
  const m = useNewHk(onClose, edit);
  const { draft: d, step } = m;
  const id = NEW_STEPS[step].id;
  const title =
    upper(d.name.trim() || d.word || 'ΗΚΑΙ') + ' · ' + upper(DOW_FULL[parseD(m.day).getDay()]) + ' ' + dmy(m.day);
  return (
    <Dialog
      title={(m.editing ? editTitle : newTitle)(d.word, step)}
      size="full"
      dirty={false}
      onClose={onClose}
      footer={
        <>
          {step > 0 && (
            <Button variant="outline" onClick={() => m.go(step - 1)}>
              ‹ Πίσω
            </Button>
          )}
          <span className="hknew__sp" />
          {step === NEW_LAST ? (
            <Button disabled={!!m.all || m.busy} why={m.all ? m.all.text : 'Γράφεται…'} onClick={m.save}>
              {m.editing ? 'Αποθήκευση' : 'Φτιάξε την ' + (d.word || 'ΗΚΑΙ')}
            </Button>
          ) : (
            <Button disabled={!!m.problem} why={m.problem} onClick={() => m.go(step + 1)}>
              Επόμενο ›
            </Button>
          )}
        </>
      }
    >
      <div className="hknew">
        <StepLine step={step} onGo={m.go} />
        <div className="hknew__q">{m.editing && id === 'start' ? 'Το όνομα και το χαρτί' : newQuestion(id)}</div>
        {m.problem && <p className="hknew__problem">{m.problem}</p>}
        <div className="hknew__cols">
          <div className="hknew__left">
            <Body id={id} m={m} />
          </div>
          <NewHkPaper grid={m.grid} title={title} land={d.land} />
        </div>
      </div>
    </Dialog>
  );
}
