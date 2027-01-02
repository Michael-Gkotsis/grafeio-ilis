// The Greek words of the day view of the camp.
//
// Purpose: the times of the hours strip and the panel, and what the label of a place says.
// Does NOT: choose who stands where (core/camp/day.ts).
// Owner layer: renderer/widgets/camp. Covering test: test/camp-day-screen.test.ts.
import {
  atHour,
  dayText,
  placeText,
  type PlaceDay,
  type PlaceState,
  type SeatRow,
  type Span,
} from '../../../../core/camp/day';

const two = (n: number) => String(n).padStart(2, '0');

// «14» for a whole hour, «14:30» else; midnight at the end of a span is «24».
function time(min: number, atEnd: boolean): string {
  const h = two(Math.floor(min / 60) % 24);
  if (min % 60) return `${h}:${two(min % 60)}`;
  return atEnd && h === '00' ? '24' : h;
}

/** «14–16» or «14:30–16». */
export const cutWords = (cut: Span): string => `${time(cut.start, false)}–${time(cut.end, true)}`;

/** «14–16, 22–24»; '' for the whole day. */
export const spanWords = (spans: readonly Span[]): string => spans.map(cutWords).join(', ');

/** «1 κενή», «3 κενές». */
export const emptyWords = (n: number): string => (n === 1 ? '1 κενή' : `${n} κενές`);

/** What one place says: its colour and its strong line. `cut` null = the whole day. */
export function labelOf(place: PlaceDay, cut: Span | null): { state: PlaceState; text: string } {
  if (cut) {
    const { state, rows } = atHour(place, cut);
    return { state, text: placeText(place, rows, cut) };
  }
  if (!place.rows.length) return { state: 'none', text: '' };
  return { state: place.rows.some((r) => r.name === null) ? 'empty' : 'on', text: dayText(place) };
}

/** The whole text of a place for a screen reader. */
export function spokenOf(place: PlaceDay, label: { state: PlaceState; text: string }): string {
  if (!label.text) return place.name;
  return label.state === 'off' ? `${place.name}, υπηρεσία ${label.text}` : `${place.name}, ${label.text}`;
}

/** The label of a row in the panel: a place with many services names the service. */
export function rowLabel(place: PlaceDay, row: SeatRow): string {
  if (new Set(place.rows.map((r) => r.tag)).size < 2) return row.label;
  const same = place.rows.filter((r) => r.tag === row.tag).length;
  return same < 2 || row.label === row.tag ? row.tag : `${row.tag} ${row.label}`;
}

/** The title of an empty seat outside its place: «Θαλαμοφύλακας 2ος», «Λ/Υ». */
export const seatTitle = (seat: { service: string; label: string }): string =>
  seat.label === seat.service ? seat.service : `${seat.service} ${seat.label}`;
