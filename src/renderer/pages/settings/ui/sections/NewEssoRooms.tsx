// Step 4 «Θάλαμοι» of «Νέα ΕΣΣΟ…» (PB.4b, mockup A24): the rooms of the new men and the optional bed limits.
// Purpose: `RoomsStep` = the table Θάλαμος | Νέοι | Μένουν | Κρεβάτια, «Χωρίς θάλαμο N» with «Μοίρασε όσους λείπουν» and
//   «Δες τους N…» (a room select per man). Shown only for a unit with rooms.
// Does NOT: hold state (model/useEssoRooms.ts), decide the spread (core/esso/roomPlan.ts) or write anything: the choices go
//   into the start request (`rooms`, `beds`) and main applies them before the import.
// Owner layer: renderer/pages/settings. Why: 180 new men arrive with no room; the sergeant puts them into free beds in one press.
// Covering test: test/pb4b-esso-wizard-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import {
  MAX_BEDS,
  roomLines,
  spreadRooms,
  spreadText,
  withoutRoom,
  withoutText,
  roomOfMan,
} from '../../../../../core/esso/roomPlan';
import { roomName } from '../../../../../core/model/roomNames';
import { roomCfg } from '../../../../../core/model/settingsAccess';
import { drawnBeds } from '../../../../../core/rooms/beds';
import { Alert, Button, Select, type ValueEvent } from '../../../../shared/ui';
import type { WizardModel } from './wizardModel';

/** The list «Δες τους»: every new man with the room he gets, the ones with no room first. */
function MenList({ m, n }: { m: WizardModel; n: number }) {
  const { men, pick, setPick, settings } = m;
  const rooms = Array.from({ length: n }, (_, i) => i + 1);
  const sorted = [...men].sort((a, b) => Number(roomOfMan(a, pick, n) != null) - Number(roomOfMan(b, pick, n) != null));
  return (
    <ul className="essorooms__men">
      {sorted.map((x) => (
        <li key={x.k} className="essorooms__man">
          <span>{x.name}</span>
          <Select
            className="ui-input"
            aria-label={'Θάλαμος: ' + x.name}
            value={roomOfMan(x, pick, n) ?? ''}
            onChange={(ev: ValueEvent) => {
              const next = { ...pick };
              if (ev.target.value) next[x.k] = Number(ev.target.value);
              else delete next[x.k];
              setPick(next);
            }}
          >
            <option value="">Χωρίς θάλαμο</option>
            {rooms.map((room) => (
              <option key={room} value={room}>
                {roomName(settings, room)}
              </option>
            ))}
          </Select>
        </li>
      ))}
    </ul>
  );
}

/** One bed field: empty = no limit. */
function BedsInput({ m, room }: { m: WizardModel; room: number }) {
  const { beds, setBeds } = m;
  return (
    <input
      className="ui-input essorooms__beds"
      inputMode="numeric"
      aria-label={'Κρεβάτια ' + roomName(m.settings, room)}
      placeholder="χωρίς όριο"
      value={beds[String(room)] ?? ''}
      onChange={(ev: ChangeEvent<HTMLInputElement>) => {
        const next = { ...beds };
        const v = Math.floor(Number(ev.target.value));
        if (ev.target.value.trim() === '') delete next[String(room)];
        else if (v >= 1 && v <= MAX_BEDS) next[String(room)] = v;
        setBeds(next);
      }}
    />
  );
}

/** The step «Θάλαμοι των νέων». */
export function RoomsStep({ m }: { m: WizardModel }) {
  const { state, settings, men, pick, setPick, beds, stay, note, setNote } = m;
  const [open, setOpen] = useState(false);
  const n = roomCfg(settings).n;
  const stayRooms = state.people.filter((p) => p.active && stay.has(p.id)).map((p) => p.room);
  const lines = roomLines(settings, men, pick, stayRooms, beds, drawnBeds(state));
  const missing = withoutRoom(men, pick, n);
  const spread = () => {
    const s = spreadRooms(lines, missing);
    setPick({ ...pick, ...s.picks });
    setNote(spreadText(s, missing.length));
  };
  return (
    <>
      <div className="field">
        <span className="field__label">Θάλαμοι των νέων</span>
        <table className="essorooms">
          <thead>
            <tr>
              <th scope="col" className="essorooms__h">
                Θάλαμος
              </th>
              <th scope="col" className="essorooms__h essorooms__num">
                Νέοι
              </th>
              <th scope="col" className="essorooms__h essorooms__num">
                Μένουν
              </th>
              <th scope="col" className="essorooms__h">
                Κρεβάτια
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.room}>
                <td className="essorooms__c">{l.label}</td>
                <td className="essorooms__c essorooms__num">{l.news}</td>
                <td className="essorooms__c essorooms__num">{l.stays}</td>
                <td className="essorooms__c">
                  {l.drawn ? (
                    <>
                      {l.beds} από την κάτοψη
                    </>
                  ) : (
                    <BedsInput m={m} room={l.room} />
                  )}
                  {l.free != null && l.free < 0 && (
                    <span className="essorooms__over"> πάνω από το όριο ({-l.free})</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <span className="field__help">Κρεβάτια = προαιρετικό όριο του θαλάμου. Κενό = χωρίς όριο.</span>
      </div>
      <div className="essorooms__bar">
        <b>{withoutText(missing.length)}</b>
        <Button size="sm" variant="outline" disabled={!missing.length} why="Όλοι έχουν ήδη θάλαμο" onClick={spread}>
          Μοίρασε όσους λείπουν
        </Button>
        {men.length > 0 && (
          <Button size="sm" variant="link" onClick={() => setOpen(!open)}>
            Δες τους {missing.length || men.length}…
          </Button>
        )}
      </div>
      {note && (
        <Alert tone={note.includes('Έμειναν') ? 'warn' : 'info'}>
          <span>{note}</span>
        </Alert>
      )}
      {!men.length && (
        <span className="field__help">Δεν έχεις νέους στρατιώτες ακόμα: μπορείς να βάλεις μόνο τα κρεβάτια.</span>
      )}
      {open && men.length > 0 && <MenList m={m} n={n} />}
    </>
  );
}
