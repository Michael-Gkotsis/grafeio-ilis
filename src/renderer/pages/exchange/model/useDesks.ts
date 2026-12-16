// State and actions of the block «Γραφεία του γραφείου»: the state of the desks, one round on the folder or on a USB, the full database.
//
// Purpose: `useDesks(org, setOrg)` reads `orgDeskState` (only when the office has desks) and runs `orgDeskSync` / `orgDeskFullOpen`.
// Does NOT: call any api with no desks, decide words (model/deskView.ts) or draw (ui/DeskTable.tsx).
// Owner layer: renderer/pages/exchange. Covering test: test/levels-desk-screens.test.ts.
import { useCallback, useEffect, useState } from 'react';
import { hasDesks, type OrgFile } from '../../../../core/org';
import type { DeskStateRow, TakeLine } from '../../../../shared/ipc/org';
import { useToast } from '../../../shared/ui';
import { deskTakeLines, type FullPlace } from './deskView';

/** The desks, the lines of the last round and the buttons. */
export function useDesks(org: OrgFile | null, setOrg: (o: OrgFile) => void) {
  const toast = useToast();
  const on = !!org && hasDesks(org);
  const [desks, setDesks] = useState<DeskStateRow[]>([]);
  const [lines, setLines] = useState<TakeLine[] | null>(null);
  const [full, setFull] = useState<FullPlace | null>(null);
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => {
    const r = await window.api.orgDeskState();
    if (r.ok) setDesks(r.desks);
  }, []);
  useEffect(() => {
    if (!on) return setDesks([]);
    void reload();
  }, [on, reload, org]);
  /** «Ανταλλαγή τώρα» (folder) and «Με USB…»: one round, then its lines and the new state. A closed dialog = nothing. */
  const sync = async (place: 'folder' | 'usb') => {
    setBusy(true);
    try {
      const r = await window.api.orgDeskSync(place);
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', title: 'Δεν έγινε η ανταλλαγή', text: r.error });
      setOrg(r.org);
      setLines(deskTakeLines(r.lines));
      if (r.needFull) setFull(place);
      await reload();
    } finally {
      setBusy(false);
    }
  };
  /** «Άνοιξε την πλήρη βάση…»: the app restarts when it works. */
  const openFull = async () => {
    const r = await window.api.orgDeskFullOpen();
    if (r && !r.ok) toast({ tone: 'bad', title: 'Δεν άνοιξε η πλήρης βάση', text: r.error });
  };
  return { on, desks, lines, closeLines: () => setLines(null), full, busy, sync, openFull };
}
