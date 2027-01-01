// Έντυπα › form page, «Έλεγχος»: the form in words, one row for each step with «Άλλαξε», and a banner when something
// is missing (with the button that goes there) or when the form came from a ready example.
// Purpose: `StepCheck`.
// Does NOT: make the words (model/flow.ts `checkRows`) or save (the bar at the bottom, ui/FlowFrame.tsx).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign, plan section 4.7 (pictures 10 to 12): a job the user
//   does rarely ends with a check; the check is also the page a saved form opens on.
// Covering test: test/reports-flow-frame.test.ts.
import { Badge, Button, NextStep } from '../../../../shared/ui';
import { STEP, checkRows, needOf } from '../../model/flow';
import type { ReportPageModel } from '../../model/useReportPage';
import { whichStep } from '../../../../../core/tableview/things/words';

// what the page says above the rows: something is missing, or the example is ready
function banner({ facts, names, goStep, quick, editing }: ReportPageModel) {
  // «ποια μπαίνουν», «ποιες μπαίνουν» for a table of records
  const of = facts.r.rec?.of;
  const who = of ? whichStep(of).replace('Π', 'π') : 'ποιοι μπαίνουν';
  const need = needOf(facts);
  if (need)
    return (
      <NextStep
        tone="warn"
        title={'Λείπει κάτι: ' + need.text}
        actions={
          need.step > STEP.start && (
            <Button variant="outline" onClick={() => goStep(need.step)}>
              Άνοιξε το «{names[need.step - 1]}»
            </Button>
          )
        }
      >
        Το έντυπο αποθηκεύεται μόλις το βάλεις.
      </NextStep>
    );
  if (quick && !editing)
    return (
      <NextStep
        tone="info"
        title="Έβαλα ό,τι έχει το υπόδειγμα. Θέλεις να αλλάξεις κάτι;"
        actions={
          <Button variant="outline" onClick={() => goStep(STEP.pick)}>
            {'Άλλαξε ' + who}
          </Button>
        }
      >
        {'Αν όχι, πάτα «Αποθήκευση». Οι περισσότεροι αλλάζουν μόνο το «' + names[STEP.pick - 1] + '».'}
      </NextStep>
    );
  return null;
}

/** «Έλεγχος»: the five answers in words, each with «Άλλαξε». */
export function StepCheck({ m }: { m: ReportPageModel }) {
  const { facts, names, goStep } = m;
  return (
    <div className="repcheck">
      {banner(m)}
      <ul className="repcheck__rows" aria-label="Το έντυπο με λόγια">
        {checkRows(facts).map((row) => (
          <li key={row.step} className="repcheck__row">
            <div className="repcheck__txt">
              <b>{row.title}</b>
              <span>
                {row.need && <Badge tone="warn">Λείπει κάτι</Badge>} {row.say}
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              aria-label={'Άλλαξε: ' + names[row.step - 1]}
              onClick={() => goStep(row.step)}
            >
              Άλλαξε
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
