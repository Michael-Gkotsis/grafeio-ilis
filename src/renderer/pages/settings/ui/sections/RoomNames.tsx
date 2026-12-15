// «Όνομα» of each room and the box «Η μονάδα δεν έχει θαλάμους» in the card «Θάλαμοι και ουλαμοί».
// Purpose: `RoomNames` (a row per room: number, own name, people) and `NoRooms` (the switch to 0 rooms), PR 2.29.
// Does NOT: hold state (model/useRooms.ts) or save anything; the card's «Αποθήκευση» does.
// Owner layer: renderer/pages/settings. Why: Michael M-24, a unit may have no rooms or rooms with own names
//   («ΘΑΛΑΜΟΣ Α»); an empty name = «Θ4» as always.
// Covering test: test/pr229-room-names.test.ts.
import type { ChangeEvent } from 'react';
import type { useRooms } from '../../model/useRooms';
import { range } from '../../model/roomsView';

type RoomsModel = ReturnType<typeof useRooms>;

/** The word of room `r` as the form has it now (own name or «Θ4»). */
export const formRoomWord = (names: string[], r: number): string => (names[r - 1] || '').trim() || 'Θ' + r;

/** The switch «Η μονάδα δεν έχει θαλάμους (0)»: on = 0 rooms; off = back to the stored count, or 8 as at the start. */
export function NoRooms({ m, restoreN }: { m: RoomsModel; restoreN: number }) {
  return (
    <label className="ui-checkrow">
      <input
        type="checkbox"
        className="ui-check"
        checked={m.n === 0}
        onChange={(e: ChangeEvent<HTMLInputElement>) => m.renum(e.target.checked ? 0 : restoreN || 8, m.per)}
      />
      Η μονάδα δεν έχει θαλάμους (0)
    </label>
  );
}

/** A table «Αρ. · Όνομα (κενό = Θ1…) · Άτομα»: one row per room; nothing with 0 rooms. */
export function RoomNames({ m }: { m: RoomsModel }) {
  if (m.n === 0) return null;
  return (
    <div className="field">
      <span className="field__label">Ονόματα θαλάμων</span>
      <span className="field__help">
        Γράψε όνομα μόνο αν θες κάτι άλλο από «Θ1», «Θ2»… Το όνομα φαίνεται στις λίστες, στα φίλτρα και στα χαρτιά, με
        κεφαλαία.
      </span>
      <table className="rooms-names">
        <thead>
          <tr>
            <th className="rooms-names__n">Αρ.</th>
            <th>Όνομα (κενό = Θ1…)</th>
            <th>Άτομα</th>
          </tr>
        </thead>
        <tbody>
          {range(m.n).map((r) => (
            <tr key={r}>
              <td className="rooms-names__n">{r}</td>
              <td>
                <input
                  className="ui-input"
                  aria-label={'Όνομα θαλάμου ' + r}
                  placeholder={'Θ' + r}
                  value={m.names[r - 1] ?? ''}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => m.setName(r - 1, e.target.value)}
                />
              </td>
              <td className="num">{m.perRoom.get(r) || 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
