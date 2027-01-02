// The side panel of one chosen place: who stands there on this day.
//
// Purpose: `PlaceSide`: name, phone, the seats with their hours, note, «Άνοιξε στις Θέσεις»; Esc closes it.
// Does NOT: change a seat itself (`onPick` of the page).
// Owner layer: renderer/widgets/camp. Covering test: test/camp-day-screen.test.ts.
import { standsIn, type PlaceDay, type Span } from '../../../../../core/camp/day';
import { Button } from '../../../../shared/ui/Button';
import { useEscape } from '../../../../shared/ui/useEscape';
import { rowLabel, spanWords } from '../../model/dayWords';
import { SeatLine } from './SideParts';

export interface PlaceSideProps {
  place: PlaceDay;
  /** The piece of the strip; null = the whole day (no row is tinted). */
  cut: Span | null;
  /** The office of the man on a seat; undefined = this office. */
  officeOf: (seat: string) => string | undefined;
  onPick?: (seat: string) => void;
  onSeats: () => void;
  onClose: () => void;
}

export function PlaceSide({ place, cut, officeOf, onPick, onSeats, onClose }: PlaceSideProps) {
  useEscape(onClose);
  const { item, rows } = place;
  return (
    <>
      <header className="campday__top">
        <h2 className="campday__title">{place.name}</h2>
        {item.phone && <p className="campday__quiet">Τηλέφωνο {item.phone}</p>}
      </header>
      {!rows.length && <p className="campday__block campday__quiet">Δεν έχει υπηρεσία αυτή τη μέρα.</p>}
      {rows.length > 0 && (
        <ul className="campday__rows campday__sec">
          {rows.map((row) => (
            <SeatLine
              key={row.seat}
              lead={rowLabel(place, row)}
              name={row.name}
              office={officeOf(row.seat)}
              time={spanWords(row.spans)}
              now={!!cut && standsIn(row, cut)}
              onPick={onPick && (() => onPick(row.seat))}
            />
          ))}
        </ul>
      )}
      {item.note && <p className="campday__block campday__note">{item.note}</p>}
      <div className="campday__block">
        <Button variant="outline" size="sm" onClick={onSeats}>
          Άνοιξε στις Θέσεις
        </Button>
      </div>
    </>
  );
}
