// The tab «Στήλες» of «ΗΚΑΙ › Στήσιμο»: the picture of the columns with today's numbers, the panel of one column, and the old cards.
// Purpose: `ColsTab` draws `ColsPicture` (the numbers are made after the first paint) and, beside it, the panel of the column that was
//   pressed; the old cards «Δικές μου στήλες» and «Στήλη ανά κατάσταση» stay below, unchanged.
// Does NOT: save anything itself (the panel does, with one command each) or count differently from the paper.
// Owner layer: renderer/pages/hkai. Why: PC.6b (Michael 15/12, mockup C13). The cards stay: they are the way to many columns at once.
// Covering test: test/pc6b-cols-screen.test.ts.
import { useEffect, useState } from 'react';
import { HkColsCard, TypeColsCard } from '../../../../features/hk-rows';
import { requestLeave } from '../../../../shared/lib/pending';
import { useStore } from '../../../../shared/model';
import { picCols, picNums } from '../../model/colsView';
import { useColsToday } from '../../model/useColsToday';
import { ColsPanel } from './ColsPanel';
import { ColsPicture } from './ColsPicture';

/** The tab. */
export function ColsTab() {
  const { state, today } = useStore();
  const [sel, setSel] = useState<string | null>(null);
  const now = useColsToday(state, today);
  const cols = picCols(state.settings);
  const col = cols.find((c) => c.key === sel);
  // a column that is gone (undo, a deleted own column) closes the panel
  useEffect(() => {
    if (sel && !col) setSel(null);
  }, [sel, col]);
  const nums = now ? picNums(state.settings, now.hk, now.vals, cols) : null;
  return (
    <div className="hkcols">
      <div className="hkstates__grid">
        <div className="hkstates__main">
          <ColsPicture cols={cols} nums={nums} sel={sel} onPick={(k) => requestLeave(() => setSel(k))} />
          <p className="note hkcols__hint">
            {sel ? 'Η στήλη που διάλεξες, με τους αριθμούς της μέρας.' : 'Πάτα μια επικεφαλίδα για να τη δεις.'}
          </p>
        </div>
        <div className="hkstates__side">
          {col && <ColsPanel key={col.key} col={col} cols={cols} onOpen={setSel} onClose={() => setSel(null)} />}
        </div>
      </div>
      <div className="stack hkcols__old">
        <HkColsCard />
        <TypeColsCard />
      </div>
    </div>
  );
}
