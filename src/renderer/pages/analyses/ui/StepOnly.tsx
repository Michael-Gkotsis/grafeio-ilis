// Step 2 «Ποιες / Ποιοι»: all of them, or only the ones a filter keeps.
//
// Purpose: `StepOnly` has two rows («Όλα» clears every filter; «Μόνο όσα διαλέγω» opens the filter window) and under them the
//   chips of the filters with «+ μόνο…» (`SentenceOnly`, which opens `FilterDialog`).
// Does NOT: build a filter (ui/FilterDialog.tsx) or run the question.
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import type { AnalysisModel } from '../model/useAnalysis';
import { withFilter } from '../model/edit';
import type { Choice } from '../model/steps';
import { FilterDialog } from './FilterDialog';
import { SentenceOnly } from './SentenceOnly';
import { StepRows } from './StepRows';

/** The step. */
export function StepOnly({ m }: { m: AnalysisModel }) {
  const [adding, setAdding] = useState(false);
  const some = (m.q.filters ?? []).length > 0;
  const rows: Choice[] = [
    { key: 'all', label: 'Όλα, χωρίς φίλτρο', on: !some },
    {
      key: 'some',
      label: 'Μόνο όσα διαλέγω',
      on: some,
      note: some ? (m.q.filters ?? []).length + ' φίλτρα' : undefined,
    },
  ];
  const pick = (key: string) => {
    if (key === 'all') m.setQ(({ filters: _drop, ...rest }) => rest);
    else if (!some) setAdding(true);
  };
  return (
    <>
      <h2 className="an__step-title">2. Ποιες / Ποιοι</h2>
      <StepRows label="Ποιες / Ποιοι" rows={rows} onPick={pick} />
      <div className="an__only">
        <SentenceOnly m={m} bare />
      </div>
      {adding && (
        <FilterDialog m={m} onClose={() => setAdding(false)} onFilter={(f) => m.setQ((x) => withFilter(x, f))} />
      )}
    </>
  );
}
