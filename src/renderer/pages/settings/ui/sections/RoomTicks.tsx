// A tick list of soldiers by room: a tick for the whole room and one for each man.
//
// Purpose: `RoomTicks` draws the rooms of `stayRooms` and gives back the new set of ticked ids.
// Does NOT: hold state or search (the caller gives the rooms that match).
// Owner layer: renderer/pages/settings. Look: essoStay.css (block `essostay`).
// Why: «Τέλος ΕΣΣΟ…» and «Ποιοι είναι οργανικοί…» show the same list.
// Covering tests: test/pd2d-screen.test.ts, test/hybrid-organic.test.ts.
import { roomTick, toggleMan, toggleRoom, type StayRoom } from '../../model/essoStay';

/** The list; `what` is the word at the end of a man's row (missing = none). */
export function RoomTicks(p: {
  rooms: StayRoom[];
  ticked: ReadonlySet<number>;
  onTick: (next: Set<number>) => void;
  what?: (on: boolean) => string;
}) {
  const { rooms, ticked, onTick, what } = p;
  return (
    <ul className="essostay__list essoend__list">
      {rooms.map((r) => (
        <li key={String(r.room)}>
          <label className="essostay__row essostay__room">
            <input
              type="checkbox"
              className="ui-check"
              aria-label={'Όλος ο θάλαμος ' + r.label}
              checked={roomTick(r, ticked) === 'all'}
              ref={(el) => {
                if (el) el.indeterminate = roomTick(r, ticked) === 'some';
              }}
              onChange={() => onTick(toggleRoom(ticked, r))}
            />
            <span>
              {r.label} ({r.ids.length}) · Όλος ο θάλαμος
            </span>
          </label>
          <ul className="essostay__list">
            {r.shown.map((m) => (
              <li key={m.id}>
                <label className="essostay__row">
                  <input
                    type="checkbox"
                    className="ui-check"
                    checked={ticked.has(m.id)}
                    onChange={() => onTick(toggleMan(ticked, m.id))}
                  />
                  <span>
                    {m.rank} {m.last} {m.first}
                  </span>
                  {what && <span className="essostay__what">{what(ticked.has(m.id))}</span>}
                </label>
              </li>
            ))}
          </ul>
        </li>
      ))}
      {!rooms.length && <li className="muted">Δεν βρέθηκε κανείς.</li>}
    </ul>
  );
}
