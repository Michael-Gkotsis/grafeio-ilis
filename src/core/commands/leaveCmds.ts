// The shapes of the commands that end a leave early, parts of the `Command` union in types.ts.
//
// Purpose: `EndLeaveCmd`: `endLeave` (one leave), `endLeaves` (many at once, PR 3.1, P-132) and `clearStatuses` (the
//   «Σβήσε» of the soldiers' calendar for leaves and statuses).
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in handlers/statusEdits.ts and handlers/endLeaves.ts.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: kept apart so types.ts stays under 400 lines. `endLeaves` is a new command name only: no key of the database changes.
// Covering test: test/pr31-returns-core.test.ts.
import type { ISODate } from '../lib/dates';

/**
 * `endLeave`: leave `id` ends on `date` at `time` («HH:MM» or «» = no hour). `endLeaves`: the same for every id of `ids`,
 * ONE command = ONE undo; the ones that cannot end are named in the text.
 */
export type EndLeaveCmd =
  | { t: 'endLeave'; id: string; date: ISODate; time: string }
  | { t: 'endLeaves'; ids: string[]; date: ISODate; time: string }
  // «Σβήσε καταστάσεις» of the soldiers' «Ημερολόγιο μήνα»: every status of `pid` that touches `from`–`to` is cut out
  // of the span (the days before and after stay), ONE undo; handlers/clearStatuses.ts
  | { t: 'clearStatuses'; pid: number; from: ISODate; to: ISODate };
