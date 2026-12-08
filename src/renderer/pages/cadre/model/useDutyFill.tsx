// The auto-fill of the month in the «Υπηρεσίες στελεχών» view.
// Purpose: `useDutyFill` makes the preview (`autoFill`), applies it as ONE command (one undo), and clears the duties that
//   were put automatically in the shown month.
// Does NOT: choose people (core/cadre/dutyFill.ts does) or draw the dialogs (ui/DutyFillDialog.tsx).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #345, 17/11).
// Covering test: test/cadre-duty-fill.test.ts.
import { useMemo, useState } from 'react';
import { autoFill, type AutoFillResult } from '../../../../shared/cadreDuty';
import { monthLabel } from '../../../../shared/cadrePlan';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { DutyOnceAsk } from '../../../features/duty-once';

/**
 * @param ym - the shown month (YYYY-MM)
 * @param ask - the «Μετρά για 1» question of the view (who got a 2nd duty on a day)
 */
export function useDutyFill(ym: string, ask: DutyOnceAsk['ask']) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const [fill, setFill] = useState<AutoFillResult | null>(null);
  const [clr, setClr] = useState<string[] | null>(null);
  const autoIds = useMemo(
    () => (state.cadreDuties || []).filter((x) => x.auto && x.date.startsWith(ym)).map((x) => x.id),
    [state.cadreDuties, ym],
  );
  const applyFill = async () => {
    const f = fill;
    setFill(null);
    // the posts of the «Μόνο στελέχη» services go in with the same command (one undo)
    const sn = f?.seats?.length || 0;
    if (!f || !(f.add.length + sn)) return;
    const n = f.add.length + sn;
    const text = 'αυτόματη συμπλήρωση ' + monthLabel(ym).toLowerCase() + ' (' + n + ')';
    const left = f.empty.length + (f.seatEmpty?.length || 0);
    const ns = await run({ t: 'setCadreDuties', add: f.add, del: [], ...(sn ? { seats: f.seats } : {}), text }, false);
    ask(state, ns, [...f.add.map((x) => x.date), ...(f.seats || []).map((x) => x.date)]);
    if (ns)
      toast({
        text:
          (n === 1 ? 'Μπήκε 1 υπηρεσία' : 'Μπήκαν ' + n + ' υπηρεσίες') +
          (left ? (left === 1 ? ', έμεινε 1 κενή' : ', έμειναν ' + left + ' κενές') : ''),
        actions: [undoMark()],
      });
  };
  const clearAuto = async () => {
    const ids = clr;
    setClr(null);
    if (!ids?.length) return;
    const text = 'σβήστηκαν οι αυτόματες ' + monthLabel(ym).toLowerCase() + ' (' + ids.length + ')';
    if (await run({ t: 'setCadreDuties', add: [], del: ids, text }, false))
      toast({ text: 'Σβήστηκαν ' + ids.length + ' αυτόματες υπηρεσίες', actions: [undoMark()] });
  };
  return {
    fill,
    clr,
    autoIds,
    preview: () => setFill(autoFill(state, ym)),
    askClear: () => setClr(autoIds),
    closeFill: () => setFill(null),
    closeClear: () => setClr(null),
    applyFill,
    clearAuto,
  };
}
