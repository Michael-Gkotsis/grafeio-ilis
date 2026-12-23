// The leave check inside step 3 of the declaration (G1 part 3, mockup 5).
// Purpose: `leaveLines` draws the leave fields (leaveFields.tsx) and the lines under the days (what is left, warnings, blocks, «Επίτρεψέ του να περάσει το όριο…») and the
//   small window of the permission.
// Does NOT: judge anything (model/leaveGate.ts) or hold state (`useDeclare` does).
// Owner layer: renderer/features/declare-status. Covering test: test/leave-check-ui.test.ts.
import { LeaveLines, OverOkDialog } from '../../../entities/leave-limit';
import type { Declare } from '../model/useDeclare';
import { freeDaysField, onDutyField } from './leaveFields';

/** The leave fields under the days and the lines of the check; nothing for a status that is not a leave. */
export function leaveLines(d: Declare) {
  return (
    <>
      {freeDaysField(d)}
      {onDutyField(d)}
      {d.gate && <LeaveLines gate={d.gate} onPermit={d.setPermit} />}
      {d.gate && d.permit !== null && <OverOkDialog pid={d.permit} onClose={() => d.setPermit(null)} />}
    </>
  );
}
