// `orgClashes` after the first paint: the ΑΣΜ that two offices below both keep in their strength (L3.6).
//
// Purpose: `useClashes(enabled, today, key)` gives the clashes (empty while they load, when none exist, or when main refused).
// Does NOT: draw anything, run when `enabled` is false (a company with no children, a desk that is not the main one, a copy
//   shown read only: they never ask), or throw when the call fails.
// Owner layer: renderer/shared/model (used by pages/exchange and pages/today, which may not import each other).
// Why: «Σήμερα» and «Ανταλλαγή» must not get slower: the copies are read in the worker, after the page is drawn.
// Covering test: test/levels-clashes-ui.test.ts.
import { useEffect, useState } from 'react';
import type { ISODate } from '../../../core/lib/dates';
import type { AsmClash } from '../../../core/org';

/** The clashes while `enabled`; asked again when `key` changes (the org file after a take, a new day). */
export function useClashes(enabled: boolean, today: ISODate, key?: unknown): AsmClash[] {
  const [clashes, setClashes] = useState<AsmClash[]>([]);
  useEffect(() => {
    if (!enabled) return setClashes([]);
    let live = true;
    const read = async () => {
      try {
        const r = await window.api.orgClashes(today);
        if (live) setClashes(r.ok ? r.clashes : []);
      } catch {
        // an old preload or a refused call: no block, no job
        if (live) setClashes([]);
      }
    };
    const id = setTimeout(() => void read(), 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [enabled, today, key]);
  return clashes;
}
