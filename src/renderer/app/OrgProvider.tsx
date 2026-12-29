// Gives every screen the office tree (`useOrg`).
//
// Purpose: `OrgProvider` reads `orgRead` and keeps the answer; screens change it with `setOrg` or ask `reload`. It reads
//   again when main says it changed something (`onRemote`, e.g. a package of the shared folder) and keeps the SAME object
//   when the file is the same. It subscribes at mount, above every page, so the guard of a copy is off then (`unsub`).
// Does NOT: write the org file or send packages (the screens call `window.api.org*`).
// Owner layer: renderer/app. Why: the side menu, «Σήμερα», «Ανταλλαγή» and the settings card must agree on the tree.
// Covering test: test/levels-screens.test.ts, test/higher-office-fresh.test.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { OrgFile } from '../../core/org';
import { OrgCtx, type OrgValue } from '../shared/model';

/** Wraps the shell. A failed read leaves `org` null: the app then looks as it did before the levels. */
export function OrgProvider({ children }: { children: ReactNode }) {
  const [org, setOrg] = useState<OrgFile | null>(null);
  const [ended, setEnded] = useState(false);
  const live = useRef(true);
  const reload = useCallback(async () => {
    try {
      const r = await window.api?.orgRead?.();
      // the same file = the same object: nothing is drawn again
      if (live.current && r?.ok) setOrg((old) => (JSON.stringify(old) === JSON.stringify(r.org) ? old : r.org));
    } catch (e) {
      console.error('org: read', e);
    }
    if (live.current) setEnded(true);
  }, []);
  useEffect(() => {
    live.current = true;
    reload();
    const off = window.api?.onRemote?.(() => void reload());
    return () => {
      live.current = false;
      off?.();
    };
  }, [reload]);
  const value = useMemo<OrgValue>(
    () => ({
      org,
      setOrg,
      reload,
      sentAt: org?.sent && org.sent.to === org.parent?.id ? org.sent.at : undefined,
      ...(ended && !org && { unread: true as const }),
    }),
    [org, reload, ended],
  );
  return <OrgCtx.Provider value={value}>{children}</OrgCtx.Provider>;
}
