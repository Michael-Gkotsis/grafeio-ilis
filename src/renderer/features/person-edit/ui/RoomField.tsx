// The «Θάλαμος» field of the soldier form.
// Purpose: `RoomField` lists the rooms of the settings with their platoon; a room outside the list stays selectable.
// Does NOT: save anything; the form that holds it does.
// Owner layer: renderer/features/person-edit. Why: moved verbatim from screens/units.ts (Phase 5.3c); only the person form uses it.
// Covering test: test/units.test.ts.
import { platoonsOf, roomCfg, roomLong, roomsOn } from '../../../../shared/domain';
import { freedBedText } from '../../../entities/room-place';
import { tipProps } from '../../../shared/lib/fieldTips';
import { useStore } from '../../../shared/model';
import { Select, type ValueEvent } from '../../../shared/ui';

// Το πεδίο «Θάλαμος» στη φόρμα στρατιώτη: λίστα με τους θαλάμους των ρυθμίσεων και τον ουλαμό τους.
// Αν ο στρατιώτης είναι ήδη σε θάλαμο εκτός λίστας (π.χ. από παλιό Δυναμολόγιο), μένει κι αυτός στη λίστα.
/** Props of `RoomField`. */
export interface RoomFieldProps {
  id: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  /** The soldier of the form; missing for a new one, who has no bed. */
  pid?: number;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** The rooms of the list: 1…n and the rooms of the men in the strength, in order. */
export const roomsShown = (n: number, people: { room?: number | null; active?: boolean }[]): number[] =>
  [...new Set([...range(n), ...people.flatMap((p) => (p.active !== false && p.room ? [p.room] : []))])].sort(
    (a, b) => a - b,
  );

export function RoomField({ id, value, onChange, pid }: RoomFieldProps) {
  const { state } = useStore();
  const pl = platoonsOf(state.settings);
  // PR 2.28 (P-008): every room of the unit: the settings count and the rooms the men are in (a unit of 10 rooms with
  // the default 8 in the settings still lists Θ9 and Θ10)
  const rooms = roomsShown(roomCfg(state.settings).n, state.people);
  if (value != null && !rooms.includes(value)) rooms.push(value);
  const unit = (r: number) => pl.find((u) => u.rooms.includes(r))?.name;
  // 0 rooms: no field (a man who still has a room keeps it, so he can be moved out of it)
  const freed = pid == null ? '' : freedBedText(state, pid, value);
  if (!roomsOn(state.settings) && value == null && !freed) return null;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id} {...tipProps('person.room', state.settings)}>
        Θάλαμος
      </label>
      <Select
        id={id}
        className="ui-input"
        value={value == null ? '' : String(value)}
        onChange={(e: ValueEvent) => onChange(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">—</option>
        {rooms.map((r) => (
          <option key={r} value={String(r)}>
            {roomLong(state.settings, r)}
            {unit(r) ? ' · ' + unit(r) : ''}
          </option>
        ))}
      </Select>
      {freed && <span className="field__help">{freed}</span>}
    </div>
  );
}
