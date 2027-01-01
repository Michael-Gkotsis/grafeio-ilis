// State and actions of «Ανταλλαγή»: the rows of the offices below, taking packages, the shared folder.
//
// Purpose: `useExchange` loads `orgRows` for today and `orgNext` (L2.8: the next package, once, when there is an office above), writes the answer of a company (`answer`), takes packages from USB or a file, and picks or clears the shared folder.
//   Every answer of main becomes a toast with its Greek text.
// Does NOT: send a package (features/org-send) or decide the words of a row (model/view.ts).
// Owner layer: renderer/pages/exchange. Why: keeps ui/ExchangeScreen.tsx short.
// Covering test: test/levels-screens.test.ts.
import { useCallback, useEffect, useState } from 'react';
import { answerHint, isMainDesk, type NextPack } from '../../../../core/org';
import type { OrgRowLine, PackPlace, TakeLine } from '../../../../shared/ipc/org';
import { useOrg, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** The state of the screen and its actions. */
export function useExchange() {
  const { org, setOrg, reload: reloadOrg } = useOrg();
  const { today } = useStore();
  const toast = useToast();
  const [rows, setRows] = useState<OrgRowLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState<NextPack | null>(null);
  const [took, setTook] = useState<{ lines: TakeLine[]; hint: string | null } | null>(null);
  const hasParent = !!org?.parent && isMainDesk(org);
  useEffect(() => {
    // the next package is read once after the first paint, and again when the org file changed (a send, a take)
    if (!hasParent) return setNext(null);
    let live = true;
    const read = async () => {
      const r = await window.api.orgNext();
      if (live) setNext(r.ok ? r.next : null);
    };
    void read();
    return () => {
      live = false;
    };
  }, [hasParent, org]);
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
      setTook({ lines: r.lines, hint: answerHint(r.lines, r.org, place) });
    } finally {
      setBusy(false);
    }
  };
  /** «Στείλε…» on the row of a company: writes the answer for it into USB or a folder. A closed dialog = nothing. */
  const answer = async (childId: string, place: 'usb' | 'file') => {
    const r = await window.api.orgAnswer(childId, place);
    if (!r) return;
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν στάλθηκε', text: r.error });
    await reloadOrg();
    toast({ tone: 'ok', text: 'Η απάντηση γράφτηκε: ' + r.file.split(/[\\/]/).pop() });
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
  /** The switch of the automatic send: one `orgSet`. */
  const setAuto = async (on: boolean) => {
    const r = await window.api.orgSet({ autoSend: on });
    if (!r.ok) return toast({ tone: 'bad', text: r.error });
    setOrg(r.org);
  };
  return { setAuto, org, setOrg, rows, next, took, closeTook: () => setTook(null), busy, take, answer, pickFolder, clearFolder };
}
