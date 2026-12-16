// Turns the change list «journal» (shared/db/journal.ts) on or off by the office tree.
//
// Purpose: `syncJournal` (gives the Store the context `journalCtxOf` makes for an org file).
// Does NOT: write packages (L2.6), prune (L2.7) or open a copy of another office (`mirror.ts` never turns it on).
// Owner layer: main (architecture), `features/org`.
// Why: the journal costs a few rows per save, so only an office with an office above, offices below (or, in Phase 3,
//   other desks) writes it. `office` = `self.id` (never changes), `desk` = 'main' (every office has one desk today).
//   Turning it off keeps the table as it is.
// Covering test: test/levels-journal.test.ts.
import type { OrgFile } from '../../../core/org';
import { readMeta } from '../../app/meta';
import { setDeskOrg } from '../../app/deskGuard';
import { store } from '../../app/state';
import { journalCtxOf } from './journalCtx';

let last = '';

/**
 * Gives the Store the context of `org`. Call after the Store is open and after every save of `org.json` that may add a
 * parent or a child. Does nothing when the context did not change since the last call.
 * @returns why the base was renewed, or null.
 */
export function syncJournal(org: OrgFile): string | null {
  setDeskOrg(org); // L3.2: the guard follows the desks (also when only an area moved and the journal context did not)
  const ctx = journalCtxOf(org);
  const id = ctx ? ctx.office + '|' + ctx.desk + (ctx.desks ? '|d' : '') : '';
  if (id === last) return null;
  last = id;
  return store.setJournal(ctx, { swap: readMeta().dbSwap });
}
