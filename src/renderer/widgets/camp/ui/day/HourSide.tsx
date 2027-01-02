// The side panel of one hour, with no place chosen: who is at each place then.
//
// Purpose: `HourSide`: one row for each place that has somebody at this hour, and the services with no place.
// Does NOT: say who stands when (core/camp/day.ts); a press only chooses the place.
// Owner layer: renderer/widgets/camp. Covering test: test/camp-day-screen.test.ts.
import { atHour, type CampDayData, type Span } from '../../../../../core/camp/day';
import type { CampChoice } from '../../../../../core/camp/links';
import { cutWords } from '../../model/dayWords';
import { ManName, ManOffice, NoPlace } from './SideParts';

export interface HourSideProps {
  data: CampDayData;
  cut: Span;
  /** The office of the man on a seat; undefined = this office. */
  officeOf: (seat: string) => string | undefined;
  onPress: (id: string) => void;
  onPlace: (choice: CampChoice) => void;
}

export function HourSide({ data, cut, officeOf, onPress, onPlace }: HourSideProps) {
  const places = data.places.map((p) => ({ ...p, rows: atHour(p, cut).rows })).filter((p) => p.rows.length);
  return (
    <>
      <header className="campday__top">
        <h2 className="campday__title">{cutWords(cut)}</h2>
      </header>
      {places.length > 0 && (
        <ul className="campday__rows campday__sec">
          {places.map((p) => (
            <li key={p.item.id}>
              <button type="button" className="campday__row campday__at" onClick={() => onPress(p.item.id)}>
                <span className="campday__atname">{p.name}</span>
                <span className="campday__atwho">
                  {p.rows.map((r) => (
                    <span key={r.seat} className={r.name === null ? 'campday__val is-empty' : 'campday__val'}>
                      {r.name === null ? 'Κενή θέση' : <ManName name={r.name} />}
                      <ManOffice office={officeOf(r.seat)} />
                    </span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <NoPlace choices={data.noPlace} onPlace={onPlace} />
    </>
  );
}
