// The steps page: the question as a sentence, five steps, and the live answer at the right (mockup b2).
//
// Purpose: `StepsPage` puts the sentence, the chips, the open step and `LiveAnswer` together, with «‹ Πίσω» / «Επόμενο ›»
//   (the last step says «Δες την απάντηση»). Every step edits the SAME question as the answer page.
// Does NOT: run the question (useAnalysis.ts) or know the rows of a step (ui/Step*.tsx).
// Owner layer: renderer/pages/analyses. Why: the user answers 3–4 small questions and sees the answer change with each.
// Covering test: test/analyses-screen.test.ts.
import { Button } from '../../../shared/ui';
import type { AnalysisModel } from '../model/useAnalysis';
import { useSteps, type StepsModel } from '../model/useSteps';
import { LiveAnswer } from './LiveAnswer';
import { StepChips, StepSentence } from './StepHead';
import { StepOnly } from './StepOnly';
import { StepRange } from './StepRange';
import { StepShow } from './StepShow';
import { StepSplit } from './StepSplit';
import { StepWhat } from './StepWhat';

/** The open step. */
function Body({ m, s }: { m: AnalysisModel; s: StepsModel }) {
  switch (s.at) {
    case 0:
      return <StepWhat m={m} />;
    case 1:
      return <StepOnly m={m} />;
    case 2:
      return <StepSplit m={m} facts={s.facts} />;
    case 3:
      return <StepRange m={m} />;
    default:
      return <StepShow m={m} />;
  }
}

/** The page. */
export function StepsPage({ m }: { m: AnalysisModel }) {
  const s = useSteps(m);
  return (
    <div className="an__main an__steps-page">
      <div className="an__steps-top">
        <StepSentence m={m} s={s} />
        <div className="an__steps-nav">
          <Button variant="outline" onClick={s.back}>
            ‹ Πίσω
          </Button>
          <Button onClick={s.next}>{s.last ? 'Δες την απάντηση' : 'Επόμενο ›'}</Button>
        </div>
      </div>
      <StepChips m={m} s={s} />
      <div className="an__steps-grid">
        <div className="an__step-body">
          <Body m={m} s={s} />
        </div>
        <LiveAnswer m={m} />
      </div>
    </div>
  );
}
