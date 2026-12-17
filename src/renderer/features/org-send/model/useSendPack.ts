// Sending a package to the office above: one call, one toast.
//
// Purpose: `useSendPack` gives `send(place, asExcel?)` and `busy`; it writes the package through `orgSend`, reads the org file again
//   (main saved the time in `org.sent`) and shows the Greek text as a toast. `sendText` is the pure text of the toast.
// Does NOT: ask where (ui/SendDialog.tsx and the table do) or write files (main does).
// Owner layer: renderer/features/org-send. Why: «Ανταλλαγή» and «Σήμερα» both send; one place keeps the same words.
// Covering test: test/levels-screens.test.ts.
import { useState } from 'react';
import type { PackPlace } from '../../../../shared/ipc/org';
import { useOrg } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** The file name of a path with `/` or `\`. */
const baseName = (file: string): string => file.split(/[\\/]/).pop() ?? file;

/** The line of the toast after a package was written. */
export const sendText = (file: string): string => 'Το πακέτο γράφτηκε: ' + baseName(file);

/** `send(place, asExcel)` (L6.2: the package inside an .xlsx for an office with no app) writes the package for the office above; the answer of main becomes a toast. Closed dialog = no toast. */
export function useSendPack() {
  const toast = useToast();
  const { reload } = useOrg();
  const [busy, setBusy] = useState(false);
  const send = async (place: PackPlace, asExcel = false): Promise<boolean> => {
    setBusy(true);
    try {
      const r = await (asExcel ? window.api.orgSend(place, true) : window.api.orgSend(place));
      if (!r) return false;
      if (!r.ok) {
        toast({ tone: 'bad', title: 'Δεν στάλθηκε', text: r.error });
        return false;
      }
      await reload();
      toast({ tone: 'ok', text: sendText(r.file) });
      return true;
    } finally {
      setBusy(false);
    }
  };
  return { send, busy };
}
