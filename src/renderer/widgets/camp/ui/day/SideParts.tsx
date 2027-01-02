// The shared parts of the side panel of the day view: a seat row, and the services with no place.
//
// Purpose: `SeatLine` = the seat at the left, the name over the hours, «Βάλε άτομο» at the right of an empty row;
//   `NoPlace` = «Δεν έχουν σημείο στο σχέδιο» with «Βάλ' το».
// Does NOT: choose which rows show (PlaceSide.tsx, DaySide.tsx, HourSide.tsx).
// Owner layer: renderer/widgets/camp. Covering test: test/camp-day-screen.test.ts.
import type { CampChoice } from '../../../../../core/camp/links';
import { Button } from '../../../../shared/ui/Button';

/** A name with its rank: the surname and the initials stay together, only the rank may stay on the line above. */
export function ManName({ name }: { name: string }) {
  const space = name.indexOf(' ');
  if (space < 0) return name;
  return (
    <>
      {name.slice(0, space + 1)}
      <span className="campday__keep">{name.slice(space + 1)}</span>
    </>
  );
}

/** The office of a man of an office below, after his name; nothing for the unit's own man. */
export const ManOffice = ({ office }: { office?: string }) =>
  office ? (
    <>
      {' '}
      <span className="campday__office">{office}</span>
    </>
  ) : null;

export interface SeatLineProps {
  /** The seat («1ος», «Λ/Υ»). */
  lead: string;
  /** null = an empty seat. */
  name: string | null;
  /** The office he comes from, when it is not this one. */
  office?: string;
  /** The words of the row when the seat is empty. */
  emptyName?: string;
  time: string;
  /** This man stands at the hour shown. */
  now?: boolean;
  onPick?: () => void;
}

export function SeatLine({ lead, name, office, emptyName = 'Κενή θέση', time, now, onPick }: SeatLineProps) {
  const empty = name === null;
  const tint = empty ? ' is-empty' : now ? ' is-now' : '';
  return (
    <li className={'campday__row campday__row--seat' + tint}>
      <span className="campday__lbl">{lead}</span>
      <span className="campday__who-cell">
        <span className="campday__val">
          {name === null ? emptyName : <ManName name={name} />}
          <ManOffice office={office} />
        </span>
        {time && <span className="campday__time">{time}</span>}
      </span>
      {empty && onPick && (
        <Button variant="outline" size="sm" className="campday__act" onClick={onPick}>
          Βάλε άτομο
        </Button>
      )}
    </li>
  );
}

export function NoPlace({ choices, onPlace }: { choices: CampChoice[]; onPlace: (choice: CampChoice) => void }) {
  if (!choices.length) return null;
  return (
    <section className="campday__sec">
      <h3 className="campday__head">Δεν έχουν σημείο στο σχέδιο</h3>
      <ul className="campday__rows">
        {choices.map((choice) => (
          <li key={choice.t + choice.id} className="campday__row">
            <span className="campday__val">{choice.name}</span>
            <Button variant="outline" size="sm" className="campday__act" onClick={() => onPlace(choice)}>
              Βάλ' το
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
