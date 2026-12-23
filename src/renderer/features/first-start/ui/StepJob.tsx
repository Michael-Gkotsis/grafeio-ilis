// Step «Δουλειά»: what the office does, as the ready set-ups of «Λειτουργίες».
//
// Purpose: `StepJob`, five tiles (mockup 6) and the place for «Άλλαξες υπολογιστή; Φέρε τα δεδομένα από αντίγραφο…».
// Does NOT: write anything (the choice goes into `settings.hide` at «Τέλος») or restore a copy itself: the button is given
//   by the app layer (`bring`), because a feature may not import another feature.
// Owner layer: renderer/features/first-start. Why: @decision Michael 23/12, «κλειστές λειτουργίες».
// Covering test: test/closed-first-start.test.ts, test/pb1-first-start-ui.test.ts.
import type { ReactNode } from 'react';
import { JOBS } from '../model/jobs';
import type { WizardModel } from '../model/useWizard';
import { Tile } from './Tile';

/** The first question. With the user's own mix of functions no tile is pressed. */
export function StepJob({ m, bring }: { m: WizardModel; bring?: ReactNode }) {
  return (
    <div className="fs-step">
      <p className="fs-help">{m.steps.length} ερωτήσεις, περίπου 5 λεπτά.</p>
      <div className="fs-tiles fs-tiles--3">
        {JOBS.map((j) => (
          <Tile key={j.id} title={j.title} help={j.help} on={m.d.job === j.id} onPick={() => m.set({ job: j.id })} />
        ))}
      </div>
      {!m.d.job && <p className="fs-help">Κρατάς τις δικές σου λειτουργίες.</p>}
      <p className="fs-help">Αλλάζει όποτε θέλεις: Ρυθμίσεις › Λειτουργίες.</p>
      {bring && <div className="fs-bring">{bring}</div>}
    </div>
  );
}
