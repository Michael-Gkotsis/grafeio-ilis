// The top of the steps page: the question as an underlined sentence, and the five step chips with ✓.
//
// Purpose: `StepSentence` writes the question from words (`sentenceParts`); each part is a button that opens its step.
//   `StepChips` is the row of the five steps: «3 Πώς να τις χωρίσω: ανά Θάλαμος», ✓ for an opened step, the open one marked.
// Does NOT: change the question or hold the open step (useSteps.ts).
// Owner layer: renderer/pages/analyses. Why: mockup b2; the chips are buttons, so the keyboard reaches every step.
// Covering test: test/analyses-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { useStore } from '../../../shared/model';
import { chipNote, sentenceParts, STEPS, type StepAt } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import type { StepsModel } from '../model/useSteps';

/** «Μέτρα [Υπηρεσίες], [ανά Θάλαμος], [από … ως …], [όλα]». */
export function StepSentence({ m, s }: { m: AnalysisModel; s: StepsModel }) {
  const parts = sentenceParts(m.q);
  return (
    <p className="an__qs">
      {parts.map((p, i) => (
        <span key={p.step}>
          <button type="button" className="an__qs-part" onClick={() => s.go(p.step)}>
            {p.text}
          </button>
          {i < parts.length - 1 ? ', ' : '.'}
        </span>
      ))}
    </p>
  );
}

/** The five chips. */
export function StepChips({ m, s }: { m: AnalysisModel; s: StepsModel }) {
  const { today } = useStore();
  return (
    <nav className="an__steps" aria-label="Τα βήματα">
      {STEPS.map((st, i) => {
        const at = i as StepAt;
        const open = s.at === at;
        const done = !open && s.seen.includes(at);
        return (
          <button
            key={st.id}
            type="button"
            className={cx('an__step', open && 'is-on', done && 'is-done')}
            aria-current={open ? 'step' : undefined}
            onClick={() => s.go(at)}
          >
            <i className="an__step-n">{done ? '✓' : i + 1}</i>
            {st.name}
            {done || open ? ': ' + chipNote(m.q, at, today, m.chart) : ''}
          </button>
        );
      })}
    </nav>
  );
}
