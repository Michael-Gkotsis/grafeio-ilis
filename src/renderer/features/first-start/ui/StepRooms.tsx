// Step 6 «Θάλαμοι»: «Έχετε θαλάμους;» and the list of rooms with their own names.
//
// Purpose: `StepRooms`: Όχι = no rooms (`rooms.n` 0), Ναι = a list (names, «Γρήγορο γέμισμα: Θ1 ως Θn», ▲▼, «× Σβήσε»,
//   «+ Θάλαμος»). Stored as the card «Θάλαμοι και ουλαμοί» stores it.
// Does NOT: ask for a group (Διμοιρία) per room: the platoons still come from «ουλαμοί» of the settings card.
// Owner layer: renderer/features/first-start. Why: PB.1a, mockups A6 and A7.
// Covering test: test/pb1-first-start-ui.test.ts.
import { useState } from 'react';
import { addRoom, DEFAULT_COUNT, moveRoom, quickFill, removeRoom } from '../model/rooms';
import type { WizardModel } from '../model/useWizard';
import { Button } from '../../../shared/ui';
import { Tile } from './Tile';

/** The list of rooms. */
function RoomList({ m }: { m: WizardModel }) {
  const [count, setCount] = useState(String(m.d.names.length || DEFAULT_COUNT));
  const setNames = (names: string[]) => m.set({ names });
  return (
    <div className="fs-rooms">
      <div className="fs-rooms__fill">
        <b>Οι θάλαμοί σας ({m.d.names.length})</b>
        <label htmlFor="fs-fill">Γρήγορο γέμισμα: Θ1 ως Θ</label>
        <input id="fs-fill" className="ui-input fs-rooms__n" value={count} onChange={(e) => setCount(e.target.value)} />
        <Button size="sm" variant="outline" onClick={() => setNames(quickFill(m.d.names, Number(count)))}>
          Φτιάξε
        </Button>
      </div>
      <ul className="fs-rooms__list">
        {m.d.names.map((name, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the room number IS the identity (names may repeat or be empty)
          <li key={i} className="fs-rooms__row">
            <span className="fs-rooms__move">
              <button type="button" aria-label="Πάνω" onClick={() => setNames(moveRoom(m.d.names, i, -1))}>
                ▲
              </button>
              <button type="button" aria-label="Κάτω" onClick={() => setNames(moveRoom(m.d.names, i, 1))}>
                ▼
              </button>
            </span>
            <input
              className="ui-input"
              aria-label={'Όνομα θαλάμου ' + (i + 1)}
              placeholder={'Θ' + (i + 1)}
              value={name}
              onChange={(e) => setNames(m.d.names.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <button type="button" className="fs-rooms__del" onClick={() => setNames(removeRoom(m.d.names, i))}>
              × Σβήσε
            </button>
          </li>
        ))}
      </ul>
      <div>
        <Button size="sm" variant="outline" onClick={() => setNames(addRoom(m.d.names))}>
          + Θάλαμος
        </Button>
        <span className="fs-help">
          {' '}
          Το όνομα φαίνεται στα φίλτρα, στην καρτέλα και στους εξοδούχους. Στο Excel γράφεται με κεφαλαία.
        </span>
      </div>
      {m.problem && (
        <p className="fs-bad" role="alert">
          {m.problem}
        </p>
      )}
      <p className="fs-help">
        Οι ουλαμοί και οι θάλαμοι εξόδου το Σαββατοκύριακο ρυθμίζονται μετά, στις Ρυθμίσεις › Θάλαμοι και ουλαμοί.
      </p>
    </div>
  );
}

/** The question and, with «Ναι», the list. */
export function StepRooms({ m }: { m: WizardModel }) {
  return (
    <div className="fs-step">
      <div className="fs-tiles fs-tiles--2">
        <Tile
          title="Όχι"
          help="Δεν μπαίνουν φίλτρα θαλάμων πουθενά"
          on={!m.d.hasRooms}
          onPick={() => m.setRooms(false)}
        />
        <Tile
          title="Ναι"
          help="Θάλαμος σε κάθε στρατιώτη, έξοδοι ανά θάλαμο"
          on={m.d.hasRooms}
          onPick={() => m.setRooms(true)}
        />
      </div>
      {m.d.hasRooms ? (
        <RoomList m={m} />
      ) : (
        <p className="fs-note">
          Χωρίς θαλάμους η εφαρμογή κρύβει τη στήλη και το φίλτρο «Θάλαμος», την επιλογή θαλάμου στους Εξοδούχους και το
          πεδίο στην καρτέλα του στρατιώτη. Όταν βάλεις θάλαμο αργότερα, ξαναγυρνούν.
        </p>
      )}
    </div>
  );
}
