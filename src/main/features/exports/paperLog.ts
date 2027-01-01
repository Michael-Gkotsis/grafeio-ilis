// Notes in the database that this desk made or printed a paper, for the other desks (kv «paperLog»).
//
// Purpose: `logPaper`.
// Does NOT: decide what is kept (core/forms/paperLog.ts), make an undo step or a line in «Ιστορικό».
// Owner layer: main (architecture), `features/exports`. Why: an office with no desks writes NOTHING, so its database is as
//   before. A failure is logged only: the paper itself was made.
// Covering test: test/paper-log.test.ts.
import { notePaper, type PaperEvent } from '../../../core/forms/paperLog';
import { hasDesks, selfDesk } from '../../../core/org';
import { today } from '../../../shared/dates';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { loadOrg } from '../org/orgDisk';

/** Logs the event of a paper of this desk; `at` is filled with now. */
export function logPaper(e: Omit<PaperEvent, 'desk' | 'at'>, at: string): void {
  try {
    const org = loadOrg(DATA);
    if (!hasDesks(org)) return;
    const next = notePaper(store.state.paperLog ?? [], { ...e, desk: selfDesk(org), at }, today());
    if (!next) return;
    store.commit({ ...store.state, paperLog: next });
    store.flush();
  } catch (err) {
    console.error('paperLog', err);
  }
}
