// State and actions of «Ανταλλαγή»: the rows of the offices below, taking packages, the shared folder.
//
// Purpose: `useExchange` loads `orgRows` for today, takes packages from USB or a file, and picks or clears the shared folder.
//   Every answer of main becomes a toast with its Greek text.
// Does NOT: send a package (features/org-send) or decide the words of a row (model/view.ts).
// Owner layer: renderer/pages/exchange. Why: keeps ui/ExchangeScreen.tsx short.
// Covering test: test/levels-screens.test.ts.
import { useCallback, useEffect, useState } from 'react';
import type { OrgRowLine, PackPlace, TakeLine } from '../../../../shared/ipc/org';
import { useOrg, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** The tone of one line of a take: new = ok, same or older = a warning, refused = bad. */
export const lineTone = (l: TakeLine): 'ok' | 'warn' | 'bad' =>
  l.status === 'new' ? 'ok' : l.status === 'old' ? 'warn' : 'bad';

/** The state of the screen and its actions. */
export function useExchange() {
  const { org, setOrg } = useOrg();
  const { today } = useStore();
  const toast = useToast();
  const [rows, setRows] = useState<OrgRowLine[]>([]);
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => {
    const r = await window.api.orgRows(today);
    if (r.ok) setRows(r.rows);
  }, [today]);
  useEffect(() => {
    reload();
  }, [reload, org]);
  const take = async (place: PackPlace) => {
    setBusy(true);
    try {
      const r = await window.api.orgTake(place);
      if (!r) return;
      if (!r.ok) {
        toast({ tone: 'bad', title: 'Δεν διαβάστηκε', text: r.error });
        return;
      }
      setOrg(r.org);
      if (!r.lines.length) {
        toast({ tone: 'warn', text: 'Δεν βρέθηκε πακέτο για σένα.' });
        return;
      }
      const worst = r.lines.some((l) => l.status === 'refused')
        ? 'bad'
        : r.lines.some((l) => l.status === 'new')
          ? 'ok'
          : 'warn';
      toast({
        tone: worst,
        title: r.lines.length === 1 ? 'Πακέτο' : r.lines.length + ' πακέτα',
        items: r.lines.map((l) => l.text),
      });
    } finally {
      setBusy(false);
    }
  };
  /** «Άλλαξε φάκελο…»: main opens the folder dialog and saves the choice. A closed dialog changes nothing. */
  const pickFolder = async () => {
    const r = await window.api.orgPickFolder();
    if (!r.ok) return toast({ tone: 'bad', text: r.error });
    if (r.org.folder !== org?.folder) toast({ tone: 'ok', text: 'Ο κοινός φάκελος είναι: ' + r.org.folder });
    setOrg(r.org);
  };
  /** «Καθάρισε»: no shared folder any more. */
  const clearFolder = async () => {
    const r = await window.api.orgSet({ folder: '' });
    if (!r.ok) return toast({ tone: 'bad', text: r.error });
    setOrg(r.org);
    toast({ tone: 'ok', text: 'Δεν υπάρχει πια κοινός φάκελος.' });
  };
  return { org, rows, busy, take, pickFolder, clearFolder };
}
