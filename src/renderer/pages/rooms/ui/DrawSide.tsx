// The fields of a bed or a φοριαμός in the right column of the drawing mode.
//
// Purpose: `LeadFields` = «Αριθμός» and «Είδος»; `StateFields` = «Κατάσταση» of each level or door.
// Does NOT: know the size fields and buttons (shared/ui/plan/SidePanel.tsx).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-screen.test.ts.
import type { RoomItem, RoomPlan } from '../../../../core/model/roomPlan';
import { NO_MAX } from '../../../../core/rooms/numbers';
import { isBed, isLock } from '../../../../core/rooms/pieces';
import { Select } from '../../../shared/ui';
import { PanelField } from '../../../shared/ui/plan';
import { changeKind, kindsOf, setBedNo, setLockNo, setSlotState } from '../model/draw';
import { placeWord, stateWord } from '../model/view';

/** Props of the fields: the piece, the draft and the way to change it (a reason = refused). */
export interface FieldProps {
  item: RoomItem;
  plan: RoomPlan;
  onChange: (next: RoomPlan | string) => void;
}

const number = (text: string) => (text.length && text.length <= NO_MAX ? text : '');

/** «Αριθμός» (one for each door of a φοριαμός) and «Είδος». */
export function LeadFields({ item, plan, onChange }: FieldProps) {
  if (!isBed(item.k) && !isLock(item.k)) return null;
  const doors = isLock(item.k) ? (item.slots ?? []) : [];
  const put = (text: string, make: (no: string) => RoomPlan) => {
    const no = number(text);
    if (no) onChange(make(no));
    return !!no;
  };
  return (
    <>
      {isBed(item.k) ? (
        <PanelField
          label="Αριθμός"
          value={item.no ?? ''}
          onCommit={(t) => put(t, (no) => setBedNo(plan, item.id, no))}
        />
      ) : (
        doors.map((slot, i) => (
          <PanelField
            // biome-ignore lint/suspicious/noArrayIndexKey: the doors of a piece never move
            key={i}
            label={doors.length > 1 ? `Αριθμός ${i + 1}` : 'Αριθμός'}
            value={slot.no ?? ''}
            onCommit={(t) => put(t, (no) => setLockNo(plan, item.id, i, no))}
          />
        ))
      )}
      <div className="planed__field">
        <span className="field__label">Είδος</span>
        <Select value={item.k} onChange={(e) => onChange(changeKind(plan, item.id, e.target.value))} aria-label="Είδος">
          {kindsOf(item.k).map((d) => (
            <option key={d.k} value={d.k}>
              {d.name}
            </option>
          ))}
        </Select>
      </div>
    </>
  );
}

/** «Κατάσταση» of each level of a bed or door of a φοριαμός. */
export function StateFields({ item, plan, onChange }: FieldProps) {
  if (!isBed(item.k) && !isLock(item.k)) return null;
  const slots = item.slots ?? [];
  return (
    <>
      {slots.map((slot, i) => {
        const label = slots.length > 1 ? `Κατάσταση ${placeWord(item, i)}` : 'Κατάσταση';
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the places of a piece never move
          <div className="planed__field" key={i}>
            <span className="field__label">{label}</span>
            <Select
              value={slot.st ?? ''}
              onChange={(e) =>
                onChange(setSlotState(plan, item.id, i, (e.target.value || undefined) as 'off' | undefined))
              }
              aria-label={label}
            >
              <option value="">{stateWord(undefined)}</option>
              <option value="off">{stateWord('off')}</option>
              {slot.st === 'hold' && <option value="hold">{stateWord('hold')}</option>}
            </Select>
          </div>
        );
      })}
    </>
  );
}
