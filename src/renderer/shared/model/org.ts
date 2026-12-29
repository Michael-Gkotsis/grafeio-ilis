// The office levels context: the org file and when this office last sent a package (from `org.sent`).
//
// Purpose: `OrgCtx` and `useOrg()`; every screen that shows the office tree (side menu, «Ανταλλαγή», «Σήμερα», the
//   settings card) reads the same value.
// Does NOT: read the file (app/OrgProvider.tsx does, through `orgRead`) or send a package (the screens call the api).
// Owner layer: renderer/shared/model. Why: without a provider (tests, a screen on its own) `org` is null and every
//   screen behaves as for a company with no tree: nothing new is drawn.
// Covering test: test/levels-screens.test.ts.
import { createContext, useContext } from 'react';
import type { OrgFile } from '../../../core/org';

/** What `useOrg()` gives. `org` is null until the file is read. */
export interface OrgValue {
  org: OrgFile | null;
  /** Keeps a new org file (every answer of `orgSet`, `orgInvite`, `orgOpenInvite`, `orgTake` has one). */
  setOrg: (org: OrgFile) => void;
  /** The local time of the last package this office sent to its current parent (`org.sent`), if any. */
  sentAt: string | undefined;
  /** Reads the org file again (after a package was sent, main saved the time). */
  reload: () => Promise<void>;
  /** The first read ended with no org file (it failed): nothing that waits for the tree may wait any more. */
  unread?: true;
}

export const OrgCtx = createContext<OrgValue>({
  org: null,
  setOrg: () => {},
  sentAt: undefined,
  reload: async () => {},
});

/** The office tree of this office. */
export const useOrg = (): OrgValue => useContext(OrgCtx);
