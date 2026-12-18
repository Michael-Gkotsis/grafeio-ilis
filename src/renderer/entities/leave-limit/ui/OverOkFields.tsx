// The fields of the permission «Μπορεί να περάσει το όριο»: the reason and, if the clerk wants, «έως N μέρες πάνω».
// Purpose: `OverOkFields` is a controlled part for a form (the card dialog) and for `OverOkDialog` (the window that blocked).
// Does NOT: save anything or hold the draft (the parent does).
// Owner layer: renderer/entities/leave-limit. Covering test: test/leave-check-ui.test.ts.
import type { ChangeEvent } from 'react';
import type { OverOkDraft } from '../model/overOk';

/** Props of {@link OverOkFields}. */
export interface OverOkFieldsProps {
  value: OverOkDraft;
  onChange: (d: OverOkDraft) => void;
  /** Prefix of the element ids (two of these parts may be open in one page). */
  id: string;
}

/** The reason box and the optional number of days. */
export function OverOkFields({ value, onChange, id }: OverOkFieldsProps) {
  const set = (p: Partial<OverOkDraft>) => onChange({ ...value, ...p });
  return (
    <div className="lvl__over">
      <div className="field">
        <label className="field__label" htmlFor={id + '-why'}>
          Γιατί του επιτρέπεται
        </label>
        <input
          id={id + '-why'}
          className="ui-input"
          placeholder="π.χ. Θάνατος συγγενή"
          value={value.why}
          onChange={(e: ChangeEvent<HTMLInputElement>) => set({ why: e.target.value })}
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={id + '-days'}>
          Έως πόσες μέρες πάνω από το όριο (προαιρετικό)
        </label>
        <input
          id={id + '-days'}
          className="ui-input lvl__days"
          type="number"
          min="1"
          placeholder="χωρίς όριο"
          value={value.days}
          onChange={(e: ChangeEvent<HTMLInputElement>) => set({ days: e.target.value })}
        />
      </div>
    </div>
  );
}
