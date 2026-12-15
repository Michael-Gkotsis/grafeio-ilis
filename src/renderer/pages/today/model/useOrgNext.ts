// `orgNext` for the card «Προς τη Μονάδα»: read once after the first paint, only when there is an office above (L2.8).
//
// Purpose: `useOrgNext(enabled, key)` gives the next package (or null while it loads, or when main refused).
// Does NOT: draw anything or run when `enabled` is false: «Σήμερα» of an office with no office above, or of a copy, calls nothing.
// Owner layer: renderer/pages/today. Why: «Σήμερα» must not get slower; the journal is read in the worker, after the page is drawn.
// Covering test: test/levels-next.test.ts (the words); the hook itself has no test.
import { useEffect, useState } from 'react';
import type { NextPack } from '../../../../core/org';

/** The next package while `enabled`; read again when `key` changes (the time of the last send). */
export function useOrgNext(enabled: boolean, key: string | undefined): NextPack | null {
  const [next, setNext] = useState<NextPack | null>(null);
  useEffect(() => {
    if (!enabled) return setNext(null);
    let live = true;
    const read = async () => {
      const r = await window.api.orgNext();
      if (live) setNext(r.ok ? r.next : null);
    };
    const id = setTimeout(() => void read(), 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [enabled, key]);
  return next;
}
