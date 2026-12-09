// Gives every screen the office tree (`useOrg`).
//
// Purpose: `OrgProvider` reads `orgRead` once and keeps the answer; screens change it with `setOrg`.
// Does NOT: write the org file or send packages (the screens call `window.api.org*`).
// Owner layer: renderer/app. Why: the side menu, «Σήμερα», «Ανταλλαγή» and the settings card must agree on the tree.
// Covering test: test/levels-screens.test.ts.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { OrgFile } from '../../core/org';
import { nowParts, today } from '../../shared/dates';
import { loadSent, saveSent } from '../shared/lib/orgSent';
import { OrgCtx, type OrgValue } from '../shared/model';

const two = (n: number) => String(n).padStart(2, '0');

/** Wraps the shell. A failed read leaves `org` null: the app then looks as it did before the levels. */
export function OrgProvider({ children }: { children: ReactNode }) {
  const [org, setOrg] = useState<OrgFile | null>(null);
  const [sent, setSent] = useState<string | undefined>(undefined);
  useEffect(() => {
    let live = true;
    const read = async () => {
      const r = await window.api?.orgRead?.();
      if (live && r?.ok) setOrg(r.org);
    };
    read();
    return () => {
      live = false;
    };
  }, []);
  const parentId = org?.parent?.id;
  useEffect(() => setSent(loadSent(parentId)), [parentId]);
  const value = useMemo<OrgValue>(
    () => ({
      org,
      setOrg,
      sentAt: sent,
      markSent: () => {
        if (!parentId) return;
        const n = nowParts();
        const at = today() + 'T' + two(n.h) + ':' + two(n.mi);
        saveSent(parentId, at);
        setSent(at);
      },
    }),
    [org, sent, parentId],
  );
  return <OrgCtx.Provider value={value}>{children}</OrgCtx.Provider>;
}
