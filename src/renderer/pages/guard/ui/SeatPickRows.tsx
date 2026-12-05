// The rows of the picker «Ποιος μπαίνει στη θέση;»: the people who can take the seat and the people who cannot.
// Purpose: `CanRow` (number, name, a note, «Έχει σειρά», «Βάλε αυτόν») and `NoRow` (name, the reason, the button that
//   asks again with the reason).
// Does NOT: place anybody (the callbacks do) or decide who can (model/seatPick.ts).
// Owner layer: renderer/pages/guard. Why: SeatPickDialog stays under the size limit.
// Covering test: test/ux-seat-pick.test.ts.
import { plainName, unitOf, type AppState, type Person } from '../../../../shared/domain';
import { RkName } from '../../../entities/person';
import { Badge, Button } from '../../../shared/ui';

/** Props of {@link CanRow}. */
export interface CanRowProps {
  n: number;
  p: Person;
  /** The small line: duties of the month and the hint of the seat. */
  note: string;
  turn: boolean;
  onPut: (p: Person) => void;
}

/** A person who can take the seat. The first one has the turn: «Έχει σειρά» and the main button. */
export function CanRow({ n, p, note, turn, onPut }: CanRowProps) {
  return (
    <li className={turn ? 'seat-pick__row is-turn' : 'seat-pick__row'}>
      <span className="seat-pick__n" aria-hidden="true">
        {n}
      </span>
      <span className="seat-pick__who">
        <b>
          <RkName p={p} fn={plainName} keep={true} />
        </b>
        {p.room != null && <span className="seat-pick__room"> · Θάλαμος {p.room}</span>}
        <small>{note}</small>
      </span>
      {turn && <Badge tone="ok">Έχει σειρά</Badge>}
      <Button variant={turn ? 'default' : 'outline'} onClick={() => onPut(p)}>
        Βάλε αυτόν
      </Button>
    </li>
  );
}

/** Props of {@link NoRow}. */
export interface NoRowProps {
  p: Person;
  why: string;
  /** The word of the button: the person holds another seat (swap or move), or the rule says no. */
  label: string;
  state: AppState;
  onPut: (p: Person, why: string) => void;
}

/** A person who cannot take the seat: the reason in words, and a button that asks again before it goes on. */
export function NoRow({ p, why, label, state, onPut }: NoRowProps) {
  return (
    <li className="seat-pick__row is-no">
      <span className="seat-pick__who">
        <b>
          <RkName p={p} fn={plainName} keep={true} />
        </b>
        <small>{p.cid ? 'Στέλεχος' : unitOf(p, state.settings) || ' '}</small>
        <span className="seat-pick__why">{why}</span>
      </span>
      <Button variant="outline" onClick={() => onPut(p, why)}>
        {label}
      </Button>
    </li>
  );
}
