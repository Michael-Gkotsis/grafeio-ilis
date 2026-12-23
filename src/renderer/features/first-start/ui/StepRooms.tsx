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
import { fnShown, sideShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { shownOf, type FirstDraft } from '../model/draft';
import { Tile } from './Tile';

/** «στα φίλτρα, στην καρτέλα και στους εξοδούχους» without the parts of closed functions. */
function roomPlaces(d: FirstDraft): string {
  const st = shownOf(d);
  const people = sideShown(st, 'p');
  return joinWords(['στα φίλτρα', people && 'στην καρτέλα', fnShown(st, 'outs') && 'στους εξοδούχους'], 'και');
}

/** What the screens hide with no rooms, without the parts of closed functions. */
function hiddenWithNoRooms(d: FirstDraft): string {
  const st = shownOf(d);
  const words = [
    'τη στήλη και το φίλτρο «Θάλαμος»',
    fnShown(st, 'outs') && 'την επιλογή θαλάμου στους Εξοδούχους',
    sideShown(st, 'p') && 'το πεδίο στην καρτέλα του στρατιώτη',
  ];
  return joinWords(words, 'και');
}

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
          Το όνομα φαίνεται {roomPlaces(m.d)}. Στο Excel γράφεται με κεφαλαία.
        </span>
      </div>
      {m.problem && (
        <p className="fs-bad" role="alert">
          {m.problem}
        </p>
      )}
      <p className="fs-help">
        {fnShown(shownOf(m.d), 'outs') ? 'Οι ουλαμοί και οι θάλαμοι εξόδου το Σαββατοκύριακο' : 'Οι ουλαμοί'} ρυθμίζονται
        μετά, στις Ρυθμίσεις › Θάλαμοι και ουλαμοί.
      </p>
    </div>
  );
}

/** The question and, with «Ναι», the list. */
export function StepRooms({ m }: { m: WizardModel }) {
  const st = shownOf(m.d);
  const extra = [sideShown(st, 'p') && 'Θάλαμος σε κάθε στρατιώτη', fnShown(st, 'outs') && 'έξοδοι ανά θάλαμο'];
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
          help={extra.filter(Boolean).join(', ') || 'Ονόματα θαλάμων'}
          on={m.d.hasRooms}
          onPick={() => m.setRooms(true)}
        />
      </div>
      {m.d.hasRooms ? (
        <RoomList m={m} />
      ) : (
        <p className="fs-note">
          Χωρίς θαλάμους η εφαρμογή κρύβει {hiddenWithNoRooms(m.d)}. Όταν βάλεις θάλαμο αργότερα, ξαναγυρνούν.
        </p>
      )}
    </div>
  );
}
