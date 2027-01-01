// The leave columns of the «Στελέχη» list and the «Άδειες σε Excel» export.
// Purpose: `useLeaveCols` gives the balance of every member for this year (columns «Άδειες» and «Απαλλ.») and the action
//   that makes the Excel with all balances.
// Does NOT: compute the balances (core/cadre/balance.ts) or draw the columns (ui/CadreRow.tsx).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadre.ts, Michael 17/11).
// Covering test: test/cadre-page-view.test.ts, test/cadre-balance.test.ts.
import { useMemo, useState } from 'react';
import { leaveCols, summaries } from '../../../../shared/cadreBalance';
import { quotaShort } from '../../../../shared/cadrePlan';
import { useStore } from '../../../shared/model';
import { useMedia, useToast } from '../../../shared/ui';
import { MID_QUERY, gridAll, gridLv } from './view';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';

/**
 * @returns `year` (of today), `sums` (balance per member id), `lvCols` (one column per kind of leave: id, name, short
 *   label), `mid` (a window 1280 to 1439 px wide: narrower columns, short button), `grid` (the table columns with them; `withOffice`: with «Λόχος/Ίλη», see `gridAll`), `xlLv` (the leave export runs) and `exportLeave`, which
 *   makes the new Excel of all members and toasts its name, or why it failed
 */
export function useLeaveCols(withOffice = false) {
  const { state, today } = useStore();
  const toast = useToast();
  const year = Number(today.slice(0, 4));
  const sums = useMemo(
    () => summaries(state, year, today),
    [state.cadreList, state.cadreAbs, state.cadreGrants, state.settings, state.guards, state.dutyLog, year, today],
  );
  const lvCols = useMemo(
    () => leaveCols(state, sums).map((q) => ({ id: q.id, name: q.name, short: quotaShort(q, state.settings.lists) })),
    [state.cadreList, state.settings, sums],
  );
  const mid = useMedia(MID_QUERY);
  const grid = useMemo(() => (withOffice ? gridAll : gridLv)(lvCols.length, mid), [lvCols, withOffice, mid]);
  const [xlLv, setXlLv] = useState(false);
  const exportLeave = async () => {
    setXlLv(true);
    try {
      const r = await window.api.exportCadreLeave(year);
      toast(
        r.ok
          ? {
              text: 'Βγήκε ' + fileWhere(r.file) + ': άδειες και απαλλαγές στελεχών ' + year + '.',
              actions: [folderAction()],
            }
          : { tone: 'bad', title: 'Δεν βγήκε.', text: r.error },
      );
    } finally {
      setXlLv(false);
    }
  };
  return { year, sums, lvCols, grid, mid, xlLv, exportLeave };
}
