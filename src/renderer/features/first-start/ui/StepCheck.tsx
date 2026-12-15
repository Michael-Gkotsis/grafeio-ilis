// Step 7 «Έλεγχος»: one line per answer, each with «Άλλαξε».
//
// Purpose: `StepCheck` (the words come from model/texts.ts `checkLines`; «Άλλαξε» jumps to that step).
// Does NOT: save. «Τέλος» does, as one change.
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A8.
// Covering test: test/pb1-first-start-ui.test.ts.
import { checkLines } from '../model/texts';
import { STEPS } from '../model/draft';
import type { WizardModel } from '../model/useWizard';
import { Button } from '../../../shared/ui';

/** The answers as words. */
export function StepCheck({ m }: { m: WizardModel }) {
  return (
    <div className="fs-step">
      <div className="fs-card">
        <dl className="fs-kv fs-kv--check">
          {checkLines(m.d).map((l) => (
            <div key={l.step} className="fs-kv__row">
              <dt>{l.title}</dt>
              <dd>{l.text}</dd>
              <Button size="sm" variant="outline" onClick={() => m.goTo(STEPS.findIndex((s) => s.id === l.step))}>
                Άλλαξε
              </Button>
            </div>
          ))}
        </dl>
      </div>
      <p className="fs-note">
        Δεν γράφεται κανένα Excel τώρα. Τα χαρτιά βγαίνουν όταν τα ζητήσεις. Το «Τέλος» τα σώζει όλα μαζί, και μία
        «Αναίρεση» τα παίρνει πίσω.
      </p>
    </div>
  );
}
