// State and actions of the dialog «Συγκεντρωτική δύναμη» (office levels, L2.3).
//
// Purpose: `useUnitSum` loads the lines of `orgRows` when the dialog opens, gives the stale sentences
//   (`unitSumStale`) and makes the paper (Excel or print preview) with the toast of the result.
// Does NOT: draw anything (ui/UnitSumButton.tsx) or build the file (main: `exportUnitSum`).
// Owner layer: renderer/features/unit-sum. Why: keeps the button component small; same toast words as `useImer`.
// @decision Michael 15/12: the header and the signatures are the ones of the other papers (no picker here).
// Covering test: test/levels-paper.test.ts.
import { useEffect, useState } from 'react';
import { unitSumStale } from '../../../../core/org';
import type { ISODate } from '../../../../core/lib/dates';
import { useToast, warnN } from '../../../shared/ui';
import { fileWhere } from '../../../shared/lib/folderTail';

/** @param date the day of the numbers (ISO); `open` = the dialog is shown (the lines load at that moment) */
export function useUnitSum(date: ISODate, open: boolean) {
  const toast = useToast();
  const [stale, setStale] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setStale(null);
    (async () => {
      const r = await window.api.orgRows(date);
      // a failed read shows no sentence: main says the same in the warnings of the export
      if (live) setStale(r.ok ? unitSumStale(r.rows, date) : []);
    })();
    return () => {
      live = false;
    };
  }, [open, date]);
  /** @param print true = the print preview, false = Excel */
  const make = async (print: boolean) => {
    setBusy(true);
    try {
      const r = await window.api.exportUnitSum(date, print);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print) toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': συγκεντρωτική δύναμη των γραφείων.' });
    } finally {
      setBusy(false);
    }
  };
  return { stale, busy, make };
}
