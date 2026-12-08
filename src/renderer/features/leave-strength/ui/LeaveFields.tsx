// The fields of the window «Εκτός δύναμης…»: date, hour, reason, new unit (PR 2.1).
// Purpose: `LeaveFields`, shared by the soldier window; the cadre window has its own (no hour).
// Does NOT: hold the state (model/useLeave.ts).
// Owner layer: renderer/features/leave-strength.
// Covering test: test/pr21-leave-view.test.ts.
import { addDays } from '../../../../shared/dates';
import { DateField, Segmented, TimeField, type ValueEvent } from '../../../shared/ui';
import { LEAVE_WHYS, type LeaveDraft } from '../model/leaveView';

/** Props of {@link LeaveFields}. */
export interface LeaveFieldsProps {
  d: LeaveDraft;
  set: (p: Partial<LeaveDraft>) => void;
  today: string;
}

/** Date and hour side by side, then the four reasons, then the new unit. */
export function LeaveFields({ d, set, today }: LeaveFieldsProps) {
  return (
    <>
      <div className="leavewin__when">
        <div className="field">
          <label className="field__label" htmlFor="lv-on">
            Ημερομηνία
          </label>
          <DateField
            id="lv-on"
            className="ui-input"
            max={addDays(today, 366)}
            value={d.on}
            onChange={(e: ValueEvent) => e.target.value && set({ on: e.target.value })}
          />
        </div>
        <TimeField id="lv-at" label="Ώρα" value={d.at} onChange={(v: string) => set({ at: v })} now={true} />
      </div>
      <div className="field">
        <span className="field__label">Λόγος</span>
        <Segmented
          value={d.why}
          onChange={(v: string) => set({ why: v })}
          items={LEAVE_WHYS.map(([value, label]) => ({ value, label }))}
        />
        {d.why === 'ΑΛΛΟ' && (
          <input
            className="ui-input"
            aria-label="Λόγος"
            placeholder="Γράψε τον λόγο"
            value={d.other}
            onChange={(e) => set({ other: e.target.value })}
          />
        )}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="lv-to">
          Νέα μονάδα (προαιρετικό)
        </label>
        <input id="lv-to" className="ui-input" value={d.where} onChange={(e) => set({ where: e.target.value })} />
      </div>
    </>
  );
}
