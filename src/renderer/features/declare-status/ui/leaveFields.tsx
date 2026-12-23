// The two fields of a leave in step 3 of the declaration: the days that are not charged, and «στην υπηρεσία».
// Purpose: `freeDaysField` (entities/leave-limit) and `onDutyField` (the tick of an Αναρρωτική); plain functions.
// Does NOT: work the numbers out (model/freeDays.ts) or hold state (`useDeclare` does).
// Owner layer: renderer/features/declare-status. Why: whenStep.tsx is at the size limit.
// @decision Michael 23/12 (ΦΕΚ proposals 8 and 10).
// Covering test: test/leave-ready-ui.test.ts.
import type { ChangeEvent } from 'react';
import { FreeDaysField } from '../../../entities/leave-limit';
import { FekLink } from '../../../shared/model/FekLink';
import type { Declare } from '../model/useDeclare';

/** «Μέρες που δεν χρεώνονται»; nothing when the leave has no such field. */
export function freeDaysField(d: Declare) {
  const f = d.freeDays;
  if (!f) return null;
  return <FreeDaysField id="dpfree" value={f.value} edge={f.edge} onChange={(free) => d.set({ free })} />;
}

/** «Από τραυματισμό ή νόσο στην υπηρεσία», for an Αναρρωτική only. */
export function onDutyField(d: Declare) {
  if (d.cmd.type !== 'SICK') return null;
  return (
    <div className="field">
      <label className="rule">
        <input
          type="checkbox"
          className="ui-check"
          checked={d.cmd.onDuty}
          onChange={(e: ChangeEvent<HTMLInputElement>) => d.set({ onDuty: e.target.checked })}
        />
        <span>
          <b>Από τραυματισμό ή νόσο στην υπηρεσία</b>
          <small>Όλες οι μέρες μετρούν ως θητεία.</small>
        </span>
      </label>
      <FekLink id="leaveOnDuty" />
    </div>
  );
}
