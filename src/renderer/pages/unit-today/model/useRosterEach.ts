// State and actions of the dialog «Δυναμολόγιο ανά λόχο» (office levels, L2.4).
//
// Purpose: `useRosterEach` loads the offices (`orgRows`) when the dialog opens, keeps the ticks (an office with a copy starts
//   ticked) and makes the files with the toast of the result.
// Does NOT: draw anything (ui/RosterEachButton.tsx), build a file (main: `exportRosterEach`) or open a folder (main does, once).
// Owner layer: renderer/pages/unit-today. Why: same toast words as `useUnitSum`.
// Covering test: test/levels-lists.test.ts.
import { useEffect, useState } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import { useToast, warnN } from '../../../shared/ui';

/** @param date the day of the Δυναμολόγιο (ISO); `open` = the dialog is shown (the offices load at that moment) */
export function useRosterEach(date: ISODate, open: boolean) {
  const toast = useToast();
  const [lines, setLines] = useState<OrgRowLine[] | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setLines(null);
    (async () => {
      const r = await window.api.orgRows(date);
      if (!live) return;
      // the own office makes its Δυναμολόγιο itself: only the offices below are offered
      const rows = r.ok ? r.rows.filter((l) => !l.self) : [];
      setLines(rows);
      setTicked(rows.flatMap((l) => (l.row ? [l.office.id] : [])));
    })();
    return () => {
      live = false;
    };
  }, [open, date]);
  const toggle = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const make = async () => {
    setBusy(true);
    try {
      const r = await window.api.exportRosterEach(date, ticked);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({
          tone: 'warn',
          title: 'Βγήκαν ' + r.files.length + ' αρχεία, με ' + warnN(r.warnings.length),
          items: r.warnings,
        });
      else toast({ text: 'Βγήκαν ' + r.files.length + ' αρχεία: ένα Δυναμολόγιο για κάθε γραφείο.' });
    } finally {
      setBusy(false);
    }
  };
  return { lines, ticked, toggle, busy, make };
}
