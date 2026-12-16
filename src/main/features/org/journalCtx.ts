// The journal context of an office (pure part of journalOn.ts, so a test can import it without Electron).
//
// Purpose: `journalCtxOf`, `MAIN_DESK`.
// Does NOT: touch the Store (journalOn.ts does).
// Owner layer: main (architecture), `features/org`.
// Why: the journal is on only for an office with an office above, offices below or other desks (L3.1a).
// Covering test: test/levels-journal.test.ts.
import { MAIN_DESK, hasDesks, hasTree, selfDesk, type OrgFile } from '../../../core/org';
import type { JournalCtx } from '../../shared/db/journal';

/** The id of the main desk (it lives in core/org/desks.ts since L3.1a; kept here so the imports of main do not change). */
export { MAIN_DESK };

/** The journal context of an office: on (office id and desk) with a parent, children or other desks (`desks: true`, L3.3a), else null (off). */
export const journalCtxOf = (org: OrgFile | null): JournalCtx =>
  org && (hasTree(org) || hasDesks(org))
    ? { office: org.self.id, desk: selfDesk(org), ...(hasDesks(org) && { desks: true as const }) }
    : null;
