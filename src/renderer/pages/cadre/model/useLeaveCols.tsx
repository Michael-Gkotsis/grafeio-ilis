// The leave columns of the «Στελέχη» list and the «Άδειες σε Excel» export.
// Purpose: `useLeaveCols` gives the balance of every member for this year (columns «Άδειες» and «Απαλλ.») and the action
//   that makes the Excel with all balances.
// Does NOT: compute the balances (core/cadre/balance.ts) or draw the columns (ui/CadreRow.tsx).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadre.ts, Michael 17/11).
// Covering test: test/cadre-page-view.test.ts, test/cadre-balance.test.ts.
import { useMemo, useState } from 'react';
import { summaries } from '../../../../shared/cadreBalance';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/**
 * @returns `year` (of today), `sums` (balance per member id), `xlLv` (the leave export runs) and `exportLeave`, which
 *   makes the new Excel of all members and toasts its name, or why it failed
 */
export function useLeaveCols() {
  const { state, today } = useStore();
  const toast = useToast();
  const year = Number(today.slice(0, 4));
  const sums = useMemo(
    () => summaries(state, year, today),
    [state.cadreList, state.cadreAbs, state.cadreGrants, state.settings, state.guards, state.dutyLog, year, today],
  );
  const [xlLv, setXlLv] = useState(false);
  const exportLeave = async () => {
    setXlLv(true);
    try {
      const r = await window.api.exportCadreLeave(year);
      toast({
        text: r.ok ? (
          'Βγήκε ' + r.file.split(/[\\/]/).pop() + ': άδειες και απαλλαγές στελεχών ' + year + '.'
        ) : (
          <span>
            <b>Δεν βγήκε.</b> {r.error}
          </span>
        ),
      });
    } finally {
      setXlLv(false);
    }
  };
  return { year, sums, xlLv, exportLeave };
}
