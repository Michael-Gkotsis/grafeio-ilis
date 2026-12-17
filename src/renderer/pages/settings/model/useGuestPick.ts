// «Φέρε κι άλλους…» of the card «Λειτουργεί και ως Κέντρο»: pick a file, say what will go in, then bring the new men.
//
// Purpose: `useGuestPick` keeps the preview of the picked file for one box and runs the import with the series of that box.
// Does NOT: judge the rows (core/esso/guests.ts `guestRows`, in main) or draw anything (ui/sections/GuestBox.tsx).
// Owner layer: renderer/pages/settings.
// Why: PD.2a. The import never changes or takes out an organic soldier and never links the file: main enforces it.
// Covering test: test/pd2a-import.test.ts, test/pd2a-card.test.ts.
import { useState } from 'react';
import type { ImportPreview } from '../../../../shared/api';
import type { GuestEsso } from '../../../../core/model/documents';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { guestKey } from './centreView';

/** A file the user picked for one box, waiting for the second press. */
export interface GuestPick {
  box: string;
  pv: ImportPreview;
}

/** The pick state and the two presses (`choose` a file for box `i`, `bring` its new men), and `cancel`. */
export function useGuestPick(guests: GuestEsso[]) {
  const { refresh } = useStore();
  const toast = useToast();
  const [pick, setPick] = useState<GuestPick | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const choose = async (i: number) => {
    setErr('');
    const r = await window.api.pickRoster();
    if (!r) return;
    if (!r.ok) return setErr(r.error);
    setPick({ box: guestKey(guests[i]), pv: r });
  };
  const bring = async () => {
    const g = guests.find((x) => guestKey(x) === pick?.box);
    if (!pick || !g) return;
    setBusy(true);
    try {
      const r = await window.api.applyRoster(pick.pv.token, false, false, { s: g.s, y: g.y });
      if (!r.ok) return setErr(r.error);
      await refresh();
      toast({ text: r.text });
      setPick(null);
    } finally {
      setBusy(false);
    }
  };
  return { pick, err, busy, choose, bring, cancel: () => setPick(null) };
}
