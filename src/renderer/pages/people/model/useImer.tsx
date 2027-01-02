// State of the «Ημερολόγιο κωλυομένων» tab: the shown week, the grid, the dialogs and the Excel / print.
// Purpose: `useImer`, the hooks of `ImerTab`, in the order the tab always called them.
// Does NOT: draw anything (ui/ImerTab.tsx) or compute the grid (src/shared/imer.ts).
// Owner layer: renderer/pages/people. Why: moved verbatim from screens/imerologio.ts (Phase 6); hook order and the
//   memo dependency list of the grid are unchanged.
// Covering test: test/imer.test.ts, test/screens-main.test.ts.
import { useMemo, useState } from 'react';
import { addDays, type ISODate } from '../../../../shared/dates';
import { platoonShort, platoonsOf, type Person } from '../../../../shared/domain';
import { imerGrid, imerRange, sumTotals } from '../../../../shared/imer';
import { monthRange, monthShift } from '../../../../core/statuses/imerMonth';
import type { Sig } from '../../../../shared/sigs';
import { useHeadPick } from '../../../entities/doc-head';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { useParts, useToast, warnN, type Toast } from '../../../shared/ui';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';

/** Asks main for the Excel (or the print) of the shown week and toasts the result. `req.from/to` are ISODate. */
async function exportImer(
  toast: Toast,
  setXl: (busy: boolean) => void,
  req: { from: ISODate; to: ISODate; all: boolean },
  print: boolean,
  sigs?: Sig[],
  headId?: string,
) {
  setXl(true);
  try {
    const r = await window.api.exportImer(req, print, sigs, headId);
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
    } else if (print && r.warnings.length)
      toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
    else if (!print) {
      toast(
        r.warnings.length
          ? {
              tone: 'warn',
              title: 'Βγήκε, με ' + warnN(r.warnings.length),
              text: fileWhere(r.file),
              actions: [folderAction()],
              items: r.warnings,
            }
          : { text: 'Βγήκε ' + fileWhere(r.file), actions: [folderAction()] },
      );
    }
  } finally {
    setXl(false);
  }
}

/** Rows of one part, and the height of a row in px (`.imer__t td` in legacy.css); the totals still count everybody. */
const STEP = 10;
export const ROW_PX = 28.6;

/** The hooks of the tab: store, nav, toast, dialog switches and the grid of the shown week. */
export function useImer() {
  const { state, today, run, undoMark } = useStore();
  const nav = useNav();
  const toast = useToast();
  const [xl, setXl] = useState(false);
  const hp = useHeadPick('imer');
  const [codes, setCodes] = useState(false);
  const [pick, setPick] = useState<{ p: Person; d: ISODate } | null>(null);
  const all: boolean = !!nav.params.imAll;
  // P-150: «Όλος ο μήνας» lives only in the route params (screen state), never saved
  const month: boolean = !!nav.params.imMonth;
  const base = imerRange(today, nav.params.imFrom);
  // the month of today until the user moves (on the 3rd of a month the 14 days start in the month before)
  const { from, to } = month ? monthRange(nav.params.imFrom ? base.from : today) : base;
  // a total of several offices has its groups by office, so there is no platoon choice
  const units = state.joined ? [] : platoonsOf(state.settings).map((u) => platoonShort(u.name));
  const unit: string = units.includes(nav.params.imUnit) ? nav.params.imUnit : 'all';
  const st = state;
  const grid = useMemo(
    () => imerGrid(st, from, to, all, today, unit),
    [
      st.people,
      st.joined,
      st.statuses,
      st.guards,
      st.dutyLog,
      st.imer,
      st.settings,
      st.rules,
      st.dayPlan,
      from,
      to,
      all,
      today,
      unit,
    ],
  );
  const n = grid.groups.reduce((a, g) => a + g.g.rows.length, 0);
  const move = (k: number) => nav.set({ imFrom: month ? monthShift(from, k) : addDays(from, 7 * k) });
  const isDefault = !nav.params.imFrom;
  const req = { from, to, all };
  const go = (print: boolean, sigs?: Sig[], hid?: string) =>
    exportImer(toast, setXl, req, print, sigs, hid ?? hp.take());
  const sections = grid.groups;
  const total = sections.length > 1 ? sumTotals(sections.map((g) => g.tot)) : null;
  const cols = 5 + grid.days.length;
  const parts = useParts(n, STEP, 0, ROW_PX);
  return {
    D: dutyShows(state.settings),
    state,
    today,
    run,
    undoMark,
    nav,
    toast,
    xl,
    hp,
    codes,
    setCodes,
    pick,
    setPick,
    all,
    month,
    from,
    to,
    units,
    unit,
    grid,
    n,
    move,
    isDefault,
    go,
    sections,
    total,
    cols,
    parts,
    // a cell of a read-only office opens nothing: its dialog saves (Office levels 1.7)
    ro: useReadOnly(),
  };
}
