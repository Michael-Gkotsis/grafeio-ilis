// The paper of the sketch of the camp: what the user chose, its title and the table of who is where.
//
// Purpose: `CampPaper` (the choice), `campTitle`, `campTable` = the rows of `campDay` as ΘΕΣΗ x groups of hours.
// Does NOT: count anything of its own (day.ts does), measure the page (paperLayout.ts), write a file
//   (main/excelCamp.ts) or draw (renderer/widgets/camp/model/paperSvg.ts).
// Owner layer: core/camp (pure).
// Why: the window makes the drawing for the room the table leaves and main writes the table, so both need one answer.
// Covering test: test/camp-paper.test.ts.
import { sigsSaved } from '../forms/sigs';
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { AppState } from '../model/state';
import { campDay, hoursOf, spanWords, type CampDayData, type PlaceDay, type SeatRow, type Span } from './day';
import type { CampPlan } from './types';

/** `names` = places and who is there; `places` = places only; `plain` = the sketch with no place of duty. */
export type CampShow = 'names' | 'places' | 'plain';

/** One print job of the sketch. */
export interface CampPaper {
  /** Ids of the sketches, one page each. */
  plans: string[];
  /** The duty day of the names. */
  day: ISODate;
  show: CampShow;
  /** The drawings as PNG (base64), made by the window. */
  pics: { plan: string; png: string }[];
  /** «Λειτουργίες» has closed the cadre: their duties do not show. */
  noCadre?: true;
}

export interface CampRow {
  /** Name of the place; '' on its second row. */
  place: string;
  /** One cell for each group column; [] on a row with one merged cell. */
  cells: string[];
  /** The text of the merged cell over the group columns. */
  merged?: string;
}

export interface CampTable {
  /** «ΘΕΣΗ», then the hours of each group. */
  head: string[];
  rows: CampRow[];
}

export interface CampSpace {
  /** the unit lines of the head */
  lines: number;
  /** a signature has a name */
  named: boolean;
}

/** What the head and the signatures of the paper take: both decide the room of the drawing. */
export const campSpace = (s: AppState): CampSpace => ({
  lines: Math.max(1, s.settings.unit.filter(Boolean).length),
  named: sigsSaved(s.settings, 'campPlan').some((sig) => sig.name),
});

/** At most this many columns of hours. */
const MAX_GROUPS = 6;
/** A group of hours gets a column only when this many places use it. */
const MIN_PLACES = 2;

const keyOf = (spans: readonly Span[]): string => spans.map((s) => s.start + '-' + s.end).join(',');
const byStart = (a: readonly Span[], b: readonly Span[]): number => (a[0]?.start ?? -1) - (b[0]?.start ?? -1);

/** The groups of hours that have a column, in order of their first hour. */
function columnsOf(places: readonly PlaceDay[]): Span[][] {
  const used = new Map<string, { spans: Span[]; places: Set<string> }>();
  for (const place of places)
    for (const { spans } of place.rows) {
      if (!spans.length) continue;
      const group = used.get(keyOf(spans)) ?? { spans, places: new Set<string>() };
      group.places.add(place.item.id);
      used.set(keyOf(spans), group);
    }
  return [...used.values()]
    .filter((g) => g.places.size >= MIN_PLACES)
    .map((g) => g.spans)
    .sort(byStart)
    .slice(0, MAX_GROUPS);
}

// The names of some seats; `tagged` = the place has more than one service.
function namesOf(rows: readonly SeatRow[], tagged: boolean, rank: boolean): string {
  return rows.map((r) => [tagged ? r.tag : '', (rank ? r.name : r.short) ?? '—'].filter(Boolean).join(' ')).join(', ');
}

// The merged cell: the seats of hours with no column, then those of the whole day.
function mergedOf(rows: readonly SeatRow[], tagged: boolean): string {
  const groups = new Map<string, SeatRow[]>();
  for (const row of [...rows].sort(
    (a, b) => Number(!a.spans.length) - Number(!b.spans.length) || byStart(a.spans, b.spans),
  ))
    groups.set(keyOf(row.spans), [...(groups.get(keyOf(row.spans)) ?? []), row]);
  return [...groups.values()]
    .map((g) => {
      const whole = !g[0]!.spans.length;
      // why the rank only for the whole day: such a duty is mostly of the cadre, who are known by it
      return `${whole ? 'ΟΛΗ ΤΗ ΜΕΡΑ' : hoursOf(g[0]!.spans, true)}: ${namesOf(g, tagged, whole)}`;
    })
    .join(' · ');
}

// The one or two rows of a place.
function placeRows(place: PlaceDay, keys: readonly string[]): CampRow[] {
  const tagged = new Set(place.rows.map((r) => r.tag)).size > 1;
  const inColumn = (r: SeatRow) => r.spans.length > 0 && keys.includes(keyOf(r.spans));
  const hours = place.rows.filter(inColumn);
  const other = place.rows.filter((r) => !inColumn(r));
  const name = upper(place.name);
  const rows: CampRow[] = [];
  if (hours.length)
    rows.push({
      place: name,
      cells: keys.map((key) => {
        const here = hours.filter((r) => keyOf(r.spans) === key);
        return here.some((r) => r.name !== null) ? upper(namesOf(here, tagged, false)) : '';
      }),
    });
  if (other.length) rows.push({ place: rows.length ? '' : name, cells: [], merged: upper(mergedOf(other, tagged)) });
  return rows;
}

/** The table of one sketch for one duty day; null when no place has a seat. */
export function campTable(data: CampDayData): CampTable | null {
  const places = data.places.filter((p) => p.rows.length);
  if (!places.length) return null;
  const columns = columnsOf(places);
  const keys = columns.map(keyOf);
  return {
    head: ['ΘΕΣΗ', ...(columns.length ? columns.map(spanWords) : ['ΟΝΟΜΑΤΑ'])],
    rows: places.flatMap((p) => placeRows(p, keys)),
  };
}

/** The sketches of a print job, in the order of the drawing. */
export const paperSketches = (plans: readonly CampPlan[], ids: readonly string[]): CampPlan[] =>
  plans.filter((p) => ids.includes(p.id));

/** The table of one page of a job: only «Με ονόματα» has one. */
export function tableFor(
  s: AppState,
  paper: Pick<CampPaper, 'day' | 'show' | 'noCadre'>,
  plan: CampPlan,
  plans: readonly CampPlan[],
): CampTable | null {
  if (paper.show !== 'names') return null;
  const state = paper.noCadre ? { ...s, cadreDuties: [] } : s;
  return campTable(campDay(state, plan, paper.day, plans));
}

/** The title of a page; `many` = the drawing has two or more sketches, so the page says which one. */
export function campTitle(show: CampShow, plan: CampPlan, many: boolean): string {
  const title = show === 'plain' ? 'ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ' : 'ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ';
  return many ? `${title}: ${upper(plan.name)}` : title;
}
