// «Αποθήκευση σε Excel» and «Εκτύπωση» of the duty totals.
//
// Purpose: `useTotalsExport` (the busy state and the messages, like the other exports of the cadre).
// Does NOT: make the file (main: excelDutyTotals.ts). It always writes everybody, not only the rows of the search.
// Owner layer: renderer/widgets/duty-totals. Why: one press, one message.
// Covering test: test/duty-totals-screens.test.ts.
import { useState } from 'react';
import type { Split } from '../../../../core/cadre/dutyTally';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';
import { useToast, warnN } from '../../../shared/ui';
import { WHO_WORD, type TotalsWho } from './totalsView';

export function useTotalsExport(who: TotalsWho, from: string, to: string, split: Split) {
  const toast = useToast();
  const [busy, setBusy] = useState<'' | 'xl' | 'print'>('');
  const run = async (print: boolean) => {
    setBusy(print ? 'print' : 'xl');
    try {
      const r = await window.api.exportDutyTotals(who, from, to, print, split);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print)
        toast({
          text: 'Βγήκε ' + fileWhere(r.file) + ': έλεγχος υπηρεσιών, ' + WHO_WORD[who] + '.',
          actions: [folderAction()],
        });
    } finally {
      setBusy('');
    }
  };
  return { busy, run };
}
