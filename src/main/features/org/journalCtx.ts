// The journal context of an office (pure part of journalOn.ts, so a test can import it without Electron).
//
// Purpose: `journalCtxOf`, `MAIN_DESK`.
// Does NOT: touch the Store (journalOn.ts does).
// Owner layer: main (architecture), `features/org`.
// Why: the journal is on only for an office with an office above, offices below (or, in Phase 3, other desks).
// Covering test: test/levels-journal.test.ts.
import { hasTree, type OrgFile } from '../../../core/org';
import type { JournalCtx } from '../../shared/db/journal';

/** The only desk of an office until Phase 3. */
export const MAIN_DESK = 'main';

/** The journal context of an office: on (office id and desk) with a parent or children, else null (off). */
export const journalCtxOf = (org: OrgFile | null): JournalCtx =>
  org && hasTree(org) ? { office: org.self.id, desk: MAIN_DESK } : null;
