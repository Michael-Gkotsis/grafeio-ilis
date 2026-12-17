// Step 3 «Πώς να τις χωρίσω»: no split, or «ανά …» a field; «+ Και μετά ανά…» is the second split.
//
// Purpose: `StepSplit` lists the rows of `splitChoices` for split number `slot`, with the count at the right; a date field
//   has a row for each cut (μέρα, εβδομάδα, μήνα, μέρα της εβδομάδας). A press changes the question through `applySplit`.
// Does NOT: run the question or decide what a field means (words.ts).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { Button } from '../../../shared/ui';
import { applySplit, splitChoices, type Facts } from '../model/steps';
import type { AnalysisModel } from '../model/useAnalysis';
import { StepRows } from './StepRows';

/** The step. */
export function StepSplit({ m, facts }: { m: AnalysisModel; facts: Facts }) {
  const n = (m.q.by ?? []).length;
  const [second, setSecond] = useState(n > 1);
  const slot = second ? 1 : 0;
  return (
    <>
      <h2 className="an__step-title">3. Πώς να τις χωρίσω</h2>
      {second && <p className="an__note">Δεύτερο χώρισμα: τα νούμερα σπάνε και κατά αυτό.</p>}
      <StepRows
        label={second ? 'Δεύτερο χώρισμα' : 'Πρώτο χώρισμα'}
        rows={splitChoices(m.q, slot, m.all, facts)}
        onPick={(key) => m.setQ((x) => applySplit(x, slot, key, facts.own))}
      >
        {second ? (
          <Button variant="ghost" size="sm" onClick={() => setSecond(false)}>
            ‹ Πρώτο χώρισμα
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            disabled={n === 0}
            why="Διάλεξε πρώτα το πρώτο χώρισμα"
            onClick={() => setSecond(true)}
          >
            + Και μετά ανά… (δεύτερο χώρισμα)
          </Button>
        )}
      </StepRows>
    </>
  );
}
