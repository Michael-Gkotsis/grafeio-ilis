// Text helpers of the statuses: the file of a leave and a date range.
//
// Purpose: `leaveFile` (which Excel file a status belongs to), `range` (dd/mm or dd/mm–dd/mm) and `whenText` (the
//   period of a declaration in its message).
// Does NOT: change a status.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Shared by the declare and the status edit handlers.
// Covering tests: test/leave-text.test.ts, test/leaves-combos.test.ts.
import { HK } from '../model/unit';
import { dm, type ISODate } from '../lib/dates';
import type { Status } from '../model/status';

/** The Excel file a status belongs to: «Άδειες» for a leave, the ΗΚΑΙ file for a κωλυόμενος, the
 * screen «Κινήσεις» for a move (APS), else «Ιατρικά». */
export const leaveFile = (st: Status) =>
  st.type === 'LEAVE' || st.type === 'HON'
    ? 'Άδειες'
    : st.type === 'KOL'
      ? HK()
      : st.type === 'APS'
        ? 'Κινήσεις'
        : 'Ιατρικά';
/** `dd/mm`, or `dd/mm–dd/mm` when the dates differ. */
export const range = (from: ISODate, to: ISODate) => (from === to ? dm(from) : dm(from) + '–' + dm(to));
/**
 * The period of a declaration in its message: «από 01/12 χωρίς λήξη», «01/12–07/12», or with an early departure
 * «01/12–07/12 με προαναχώρηση 30/11 14:00».
 * @decision Michael 28/11
 */
export function whenText(
  c: { from: ISODate; to: ISODate },
  open: boolean,
  tm: { fromTime?: string; leaveFrom?: ISODate },
): string {
  if (open) return 'από ' + dm(c.from) + ' χωρίς λήξη';
  if (tm.leaveFrom)
    return range(tm.leaveFrom, c.to) + ' με προαναχώρηση ' + dm(c.from) + (tm.fromTime ? ' ' + tm.fromTime : '');
  return range(c.from, c.to);
}
