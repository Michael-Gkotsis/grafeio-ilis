// The side panel of the whole day, with no place chosen.
//
// Purpose: `DaySide`: how many seats are filled, the empty ones, the services with no place on the sketch, the cadre.
// Does NOT: count (core/camp/day.ts) or change anything itself.
// Owner layer: renderer/widgets/camp. Covering test: test/camp-day-screen.test.ts.
import type { CampDayData } from '../../../../../core/camp/day';
import type { CampChoice } from '../../../../../core/camp/links';
import { spanWords } from '../../model/dayWords';
import { ManName, NoPlace, SeatLine } from './SideParts';

export interface DaySideProps {
  data: CampDayData;
  onPick?: (seat: string) => void;
  onPlace: (choice: CampChoice) => void;
}

export function DaySide({ data, onPick, onPlace }: DaySideProps) {
  const names = new Map(data.places.map((p) => [p.item.id, p.name]));
  return (
    <>
      {data.total > 0 && (
        <header className="campday__top">
          <h2 className="campday__title">
            {data.filled} από {data.total} θέσεις
          </h2>
        </header>
      )}
      {data.empty.length > 0 && (
        <section className="campday__sec">
          <h3 className="campday__head">Κενές</h3>
          <ul className="campday__rows">
            {data.empty.map((seat) => (
              <SeatLine
                key={seat.seat}
                lead={seat.label}
                name={null}
                emptyName={names.get(seat.place)}
                time={spanWords(seat.spans)}
                onPick={onPick && (() => onPick(seat.seat))}
              />
            ))}
          </ul>
        </section>
      )}
      <NoPlace choices={data.noPlace} onPlace={onPlace} />
      {data.cadre.length > 0 && (
        <section className="campday__sec">
          <h3 className="campday__head">Στελέχη</h3>
          <ul className="campday__rows">
            {data.cadre.map((c) => (
              <li key={c.seat} className="campday__row">
                <span className="campday__val">
                  <ManName name={c.name} />
                </span>
                <span className="campday__lbl">{c.service}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
