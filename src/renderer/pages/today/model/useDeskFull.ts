// «Needs a full database» of this desk for the job of «Σήμερα», read once after the first paint (L3.3c).
//
// Purpose: `useDeskFull(enabled)` is true when the main desk wrote this desk a full database.
// Does NOT: call the api when `enabled` is false (an office with no desks, the main desk or a copy shown read only).
// Owner layer: renderer/pages/today. Why: «Σήμερα» must not get slower; the state is read after the page is drawn.
// Covering test: test/levels-desk-screens.test.ts.
import { useEffect, useState } from 'react';

/** True while `enabled` and the state of the desks says this PC needs a full database (a desk sees it on the main row, L3.10). */
export function useDeskFull(enabled: boolean): boolean {
  const [need, setNeed] = useState(false);
  useEffect(() => {
    if (!enabled) return setNeed(false);
    let live = true;
    const id = setTimeout(async () => {
      const r = await window.api.orgDeskState();
      if (live) setNeed(r.ok && r.desks.some((d) => d.needFull));
    }, 0);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [enabled]);
  return need;
}
