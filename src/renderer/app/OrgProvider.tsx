// Gives every screen the office tree (`useOrg`).
//
// Purpose: `OrgProvider` reads `orgRead` and keeps the answer; screens change it with `setOrg` or ask `reload`.
// Does NOT: write the org file or send packages (the screens call `window.api.org*`).
// Owner layer: renderer/app. Why: the side menu, «Σήμερα», «Ανταλλαγή» and the settings card must agree on the tree.
// Covering test: test/levels-screens.test.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { OrgFile } from '../../core/org';
import { OrgCtx, type OrgValue } from '../shared/model';

/** Wraps the shell. A failed read leaves `org` null: the app then looks as it did before the levels. */
export function OrgProvider({ children }: { children: ReactNode }) {
  const [org, setOrg] = useState<OrgFile | null>(null);
  const live = useRef(true);
  const reload = useCallback(async () => {
    const r = await window.api?.orgRead?.();
    if (live.current && r?.ok) setOrg(r.org);
  }, []);
  useEffect(() => {
    live.current = true;
    reload();
    return () => {
      live.current = false;
    };
  }, [reload]);
  const value = useMemo<OrgValue>(
    () => ({ org, setOrg, reload, sentAt: org?.sent && org.sent.to === org.parent?.id ? org.sent.at : undefined }),
    [org, reload],
  );
  return <OrgCtx.Provider value={value}>{children}</OrgCtx.Provider>;
}
