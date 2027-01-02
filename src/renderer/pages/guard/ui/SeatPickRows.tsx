// The rows of the picker «Ποιος μπαίνει στη θέση;»: the people who can take the seat and the people who cannot.
// Purpose: `CanRow` (number, name with the father's name of a namesake, a note, «Γιατί πρώτος», «Έχει σειρά», «Βάλε αυτόν»;
//   also the rows of «Έχουν έξοδο» with their own words) and `NoRow` (name, duties of the month, room, the reason, the
//   button that asks again with the reason; a second button for a second duty on one day).
// Does NOT: place anybody (the callbacks do) or decide who can (model/seatPick.ts).
// Owner layer: renderer/pages/guard. Why: SeatPickDialog stays under the size limit.
// Covering test: test/ux-seat-pick.test.ts.
import { fullName, roomLong, unitOf, type AppState, type Person, type Settings } from '../../../../shared/domain';
import { RkName } from '../../../entities/person';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Badge, Button, Dialog } from '../../../shared/ui';
import { STRICT_ASK_TXT } from '../model/seatPick';
import { OfficeChip } from './PoolParts';

/** Props of {@link CanRow}. */
export interface CanRowProps {
  n: number;
  p: Person;
  /** The small line: duties of the month and the hint of the seat. */
  note: string;
  /** The warning shown before the choice (an armed man on a strict unarmed seat). */
  warn?: string;
  turn: boolean;
  onPut: (p: Person) => void;
  /** PR 2.19: «Γιατί πρώτος: …» / «Σειρά: …» (`orderWhy`). */
  order?: string;
  /** PR 2.19: a mark under the name, e.g. «χωρίς αρ. όπλου» or «διαλέγοντάς τον φεύγει η έξοδος». */
  marks?: string[];
  /** The room settings, for the own room names (PR 2.29). */
  rooms?: Settings['rooms'];
  /** L4.3: the name of the office below this man comes from (a chip after the name). */
  office?: string;
}

/** A person who can take the seat. The first one has the turn: «Έχει σειρά» and the main button. */
export function CanRow({ n, p, note, warn, turn, onPut, order, marks, rooms, office }: CanRowProps) {
  return (
    <li className={turn ? 'seat-pick__row is-turn' : 'seat-pick__row'}>
      <span className="seat-pick__n" aria-hidden="true">
        {n}
      </span>
      <span className="seat-pick__who">
        <b>
          <RkName p={p} fn={fullName} keep={true} />
        </b>
        {office && <OfficeChip name={office} />}
        {p.room != null && <span className="seat-pick__room"> · {roomLong({ rooms }, p.room)}</span>}
        <small>{note}</small>
        {order && <small className="seat-pick__order">{order}</small>}
        {marks?.map((m) => (
          <span key={m} className="seat-pick__why">
            {m}
          </span>
        ))}
        {warn && <span className="seat-pick__why" data-strict="">{warn}</span>}
      </span>
      <span className="seat-pick__acts">
        {turn && <Badge tone="ok">Έχει σειρά</Badge>}
        <Button variant={turn ? 'default' : 'outline'} onClick={() => onPut(p)}>
          Βάλε αυτόν
        </Button>
      </span>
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
  /** PR 2.19: «Σ.Ι. Ι3 · 3 υπηρεσίες τον μήνα» (`seatMeta`) and «Θάλαμος 8». */
  meta?: string;
  /** PR 2.19 (Q7): a second button, «Βάλ' τον και στις δύο…»: the same man on two duties of one day, with a reason. */
  both?: { label: string; onPut: (p: Person, why: string) => void };
  /** L4.3: the name of the office below this man comes from. */
  office?: string;
  /** His wish of the day and a pair this seat would break. */
  marks?: string[];
}

/** A person who cannot take the seat: the reason in words, and a button that asks again before it goes on. */
export function NoRow({ p, why, label, state, onPut, meta, both, office, marks }: NoRowProps) {
  return (
    <li className="seat-pick__row is-no">
      <span className="seat-pick__who">
        <b>
          <RkName p={p} fn={fullName} keep={true} />
        </b>
        {office && <OfficeChip name={office} />}
        {p.room != null && <span className="seat-pick__room"> · {roomLong(state.settings, p.room)}</span>}
        <small>
          {[p.cid && dutyShows(state.settings).cadre ? 'Στέλεχος' : unitOf(p, state.settings), meta]
            .filter(Boolean)
            .join(' · ') || ' '}
        </small>
        <span className="seat-pick__why">{why}</span>
        {marks?.map((m) => (
          <span key={m} className="seat-pick__why">
            {m}
          </span>
        ))}
      </span>
      <span className="seat-pick__acts">
        <Button variant="outline" onClick={() => onPut(p, why)}>
          {label}
        </Button>
        {both && (
          <Button variant="outline" onClick={() => both.onPut(p, why)}>
            {both.label}
          </Button>
        )}
      </span>
    </li>
  );
}

/** Props of {@link StrictAsk}. */
export interface StrictAskProps {
  onNo: () => void;
  onYes: () => void;
}

/** The question once when an armed man is put on a strict unarmed seat. */
export function StrictAsk({ onNo, onYes }: StrictAskProps) {
  return (
    <Dialog
      title="Αυστηρά άοπλη υπηρεσία"
      onClose={onNo}
      footer={
        <>
          <Button variant="outline" onClick={onNo}>
            Άκυρο
          </Button>
          <Button data-autofocus="" onClick={onYes}>
            Βάλ’ τον παρ’ όλα αυτά
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>{STRICT_ASK_TXT}</p>
    </Dialog>
  );
}
