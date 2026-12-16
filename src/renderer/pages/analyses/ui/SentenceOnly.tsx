// «, μόνο [φίλτρο ×] [+ μόνο…]» of the sentence: the chips of the filters and the button that opens the picker.
//
// Purpose: `SentenceOnly` draws a chip for each filter («Ένοπλη: Ναι ×») and «+ μόνο…», which opens `FilterDialog`.
// Does NOT: build a filter (ui/FilterDialog.tsx and ui/FilterValue.tsx do) or run the question.
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { withFilter, withoutFilter } from '../model/edit';
import type { AnalysisModel } from '../model/useAnalysis';
import { filterText } from '../model/words';
import { FilterDialog } from './FilterDialog';

/** The filters of the question; `bare` = no word «μόνο» before the chips (the shelves of the list of data). */
export function SentenceOnly({ m, bare }: { m: AnalysisModel; bare?: boolean }) {
  const [adding, setAdding] = useState(false);
  const filters = m.q.filters ?? [];
  return (
    <>
      {filters.length > 0 && !bare && ', μόνο'}{' '}
      {filters.map((f, i) => (
        <span key={f.field} className="an__chip">
          {filterText(m.q.source, f)}
          <button
            type="button"
            className="an__chip-x"
            aria-label={'Βγάλε το φίλτρο: ' + filterText(m.q.source, f)}
            onClick={() => m.setQ((x) => withoutFilter(x, i))}
          >
            ×
          </button>
        </span>
      ))}{' '}
      <button type="button" className="an__add" onClick={() => setAdding(true)}>
        + μόνο…
      </button>
      {adding && (
        <FilterDialog m={m} onClose={() => setAdding(false)} onFilter={(f) => m.setQ((x) => withFilter(x, f))} />
      )}
    </>
  );
}
