// «Πρότεινε για τις κενές» of «Επόμενη ομάδα»: asks before it replaces days that hold another team (PR 2.4, R3-2).
// Purpose: `useStayPropose`: `propose` (runs at once when no day holds another team, else opens the question), the days of
//   the question (`ask`) and `go` (with or without `replace`). ONE command `stayNext` = one undo.
// Does NOT: pick the people (core/commands/handlers/stayNext.ts) or draw (ui/StayClashDialog.tsx).
// Owner layer: renderer/pages/guard. Why: split from StayNextBox to keep the component short.
// Covering test: test/pr24-no-duty-until.test.ts.
import { useState } from 'react';
import type { ISODate } from '../../../../shared/dates';
import { stayClashes, type StayClash } from '../../../../core/commands/handlers/stayNext';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { dayTxt } from './stayView';

/**
 * @param start the 1st day of the next period
 * @param block the id of the duty
 */
export function useStayPropose(start: ISODate, block: string) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<StayClash[] | null>(null);
  const go = async (replace: boolean) => {
    setAsk(null);
    setBusy(true);
    try {
      const ns = await run({ t: 'stayNext', date: start, block, ...(replace ? { replace: true } : {}) }, false);
      if (ns) toast({ text: 'Επόμενη ομάδα ' + dayTxt(start) + ': γέμισαν οι κενές θέσεις', actions: [undoMark()] });
    } finally {
      setBusy(false);
    }
  };
  const propose = () => {
    const clash = stayClashes(state, start, block, today);
    if (clash.length) setAsk(clash);
    else go(false);
  };
  return { busy, ask, setAsk, go, propose };
}
