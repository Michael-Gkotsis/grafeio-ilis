// Who is at each place of the camp, by hour or for one duty day.
//
// Purpose: `campDay` (the places of one sketch with their seats, the hours strip, the services with no place), `atHour`,
//   `cutNow` / `runningDay`, and the texts of a place (`placeText`, `dayText`, `hoursOf`).
// Does NOT: change the state, draw (renderer/widgets/camp) or place labels (labels.ts).
// Owner layer: core/camp (pure).
// Why: the picture, the side panel and the paper of a later step must say the same thing; the seats come from
//   `postsOn` and the names from `seatMap`, as in Θέσεις. A duty day runs from `settings.dutyStart` to the same hour of
//   the next day; minutes count from the midnight of the day, so after midnight they are 1440 and more.
// Covering test: test/camp-day.test.ts.
import { orderedCadre } from '../cadre/cadre';
import { dutyCfgOf } from '../cadre/dutyCfg';
import { cadreSeat, seatMap } from '../duty/indexes';
import { postsOn, seatAlias, twoSpans } from '../duty/posts';
import { seatName, twinShorts } from '../duty/seatNames';
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import { toMin } from '../model/shifts';
import { blocksOf, dutyStartOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { campChoices, linkPosts, splitLink, type CampChoice } from './links';
import { isPlace } from './pieces';
import type { CampItem, CampPlan } from './types';

/** Minutes from the midnight of the duty day. */
export interface Span {
  start: number;
  end: number;
}

/** One seat of a place on one day. */
export interface SeatRow {
  /** Seat key of the post, or `cd:<serviceId>:<cadreId>` for a cadre duty. */
  seat: string;
  /** Name of the service. */
  service: string;
  /** Short name for the label of a place with many services («Λ/Υ», «ΑΥΔΜ»). */
  tag: string;
  /** «1ος» or the seat's short label. */
  label: string;
  /** Rank and short name as Θέσεις writes it; null = empty seat. */
  name: string | null;
  /** The same without the rank; null = empty seat. */
  short: string | null;
  /** When the man stands; [] = the whole duty day (also when the hours are unknown). */
  spans: Span[];
}

export interface PlaceDay {
  item: CampItem;
  /** The place's own name or number, else the kind of the piece. */
  name: string;
  rows: SeatRow[];
}

/** An empty seat of a place. */
export interface EmptySeat {
  seat: string;
  service: string;
  label: string;
  spans: Span[];
  /** Id of the first place that has the seat. */
  place: string;
}

/** A cadre member on duty that day. */
export interface CadreOnDuty {
  seat: string;
  name: string;
  service: string;
}

export interface CampDayData {
  places: PlaceDay[];
  /** The pieces of the hours strip, in order. */
  cuts: Span[];
  /** Services with seats (or a cadre member) that day that no place of any plan has. */
  noPlace: CampChoice[];
  filled: number;
  total: number;
  empty: EmptySeat[];
  cadre: CadreOnDuty[];
}

const DAY = 1440;
/** A piece of the strip is never shorter than this. */
const MIN_CUT = 30;
/** With no hours at all the strip has pieces of this length. */
const PLAIN_CUT = 120;

// The hours of a post; [] for the whole day or unknown hours.
function spansOf(post: Post): Span[] {
  const spans = twoSpans(post) ?? [];
  return spans.some((s) => s.end - s.start >= DAY) ? [] : spans;
}

interface Ctx {
  s: AppState;
  date: ISODate;
  posts: Post[];
  alias: ReadonlyMap<string, string>;
  serviceName: Map<string, string>;
  seatRow: (p: Post) => SeatRow;
  cadreRows: Map<string, SeatRow[]>;
}

function seatRows(s: AppState, date: ISODate, serviceName: Map<string, string>): (p: Post) => SeatRow {
  const people = seatMap(s);
  const twins = twinShorts(s.people);
  const guards = s.guards[date] ?? {};
  return (p) => {
    const man = guards[p.k] ? people.get(guards[p.k]!) : undefined;
    const service = serviceName.get(p.block) ?? p.label;
    const short = man ? seatName(man, twins) : null;
    return {
      seat: p.k,
      service: p.kind === 'ly' ? p.short : service,
      tag: p.kind === 'ly' ? p.short : service,
      label: p.short === service && p.kind !== 'ly' ? '1ος' : p.short,
      name: man ? [rankTxt(man), short].filter(Boolean).join(' ') : null,
      short,
      spans: spansOf(p),
    };
  };
}

// The cadre duties of the day as rows, by service id: members in the order of the cadre; a duty of nobody gives none.
function cadreRowsOf(s: AppState, date: ISODate): Map<string, SeatRow[]> {
  const today = (s.cadreDuties ?? []).filter((d) => d.date === date);
  const out = new Map<string, SeatRow[]>();
  if (!today.length) return out;
  const twins = twinShorts(s.people);
  const cadre = orderedCadre(s.cadreList ?? []);
  for (const svc of dutyCfgOf(s.settings).groups.flatMap((g) => g.services)) {
    const ids = new Set(today.filter((d) => d.svc === svc.id).map((d) => d.cid));
    if (!ids.size) continue;
    const here = cadre.filter((c) => ids.has(c.id)).map((c) => cadreSeat(c, c.pid ?? 0));
    // why: a deleted member keeps the name in the old duties (core/people/personDelete.ts)
    const gone = (s.gone ?? []).filter((p) => p.cid && ids.has(p.cid));
    const rows = [...here, ...gone].map((man): SeatRow => {
      const short = seatName(man, twins);
      return {
        seat: `cd:${svc.id}:${man.cid}`,
        service: svc.name,
        tag: svc.short,
        label: svc.short,
        name: [rankTxt(man), short].filter(Boolean).join(' '),
        short,
        spans: [],
      };
    });
    if (rows.length) out.set(svc.id, rows);
  }
  return out;
}

const nameOf = (item: CampItem): string =>
  item.label || item.no || (item.k === 'route' ? 'Διαδρομή' : 'Θέση υπηρεσίας');

// The rows of one place: cadre duties first, then the seats in the order of the day; each seat once.
function placeRows(ctx: Ctx, item: CampItem): SeatRow[] {
  const links = item.links ?? [];
  const cadre = links.flatMap((l) => (l.t === 'cadre' ? (ctx.cadreRows.get(l.id) ?? []) : []));
  const mine = new Set(links.flatMap((l) => linkPosts(l, ctx.posts, ctx.alias).map((p) => p.k)));
  const seats = ctx.posts.filter((p) => mine.has(p.k)).map(ctx.seatRow);
  return [...new Map([...cadre, ...seats].map((r) => [r.seat, r])).values()];
}

// The duty day cut at every start and end of the rows.
function cutsOf(rows: readonly SeatRow[], start: number): Span[] {
  const spans = rows.flatMap((r) => r.spans);
  if (!spans.length)
    return Array.from({ length: DAY / PLAIN_CUT }, (_, i) => ({
      start: start + i * PLAIN_CUT,
      end: start + (i + 1) * PLAIN_CUT,
    }));
  const end = start + DAY;
  const inside = [...new Set(spans.flatMap((s) => [s.start, s.end]))]
    .filter((m) => m > start && m < end)
    .sort((a, b) => a - b);
  const marks = inside.reduce(
    (kept, m) => {
      if (m - kept[kept.length - 1]! >= MIN_CUT) kept.push(m);
      return kept;
    },
    [start],
  );
  if (marks.length > 1 && end - marks[marks.length - 1]! < MIN_CUT) marks.pop();
  return marks.map((m, i) => ({ start: m, end: marks[i + 1] ?? end }));
}

// The services that have somebody to show that day and no place in any plan.
function noPlaceOf(ctx: Ctx, plans: readonly CampPlan[]): CampChoice[] {
  const links = plans.flatMap((p) => p.items.filter(isPlace).flatMap((i) => i.links ?? []));
  const has = new Set(links.flatMap(splitLink).map((l) => l.t + ':' + l.id));
  const choices = new Map(campChoices(ctx.s.settings).map((c) => [c.t + ':' + c.id, c]));
  const svc = ctx.posts.map((p) => ({ t: 'svc' as const, id: p.of ?? p.block, block: p.block }));
  const cadre = [...ctx.cadreRows.keys()].map((id) => ({ t: 'cadre' as const, id, block: id }));
  const seen = new Map<string, CampChoice>();
  for (const { t, id, block } of [...svc, ...cadre]) {
    const key = t + ':' + id;
    if (has.has(key) || seen.has(key)) continue;
    seen.set(key, choices.get(key) ?? { t, id, name: ctx.serviceName.get(block) ?? id });
  }
  return [...seen.values()];
}

/**
 * The camp on one duty day.
 * @param plan the sketch shown: `places`, the counts and `empty` are of its places
 * @param plans every sketch, for `noPlace` (missing = only this one)
 */
export function campDay(s: AppState, plan: CampPlan, date: ISODate, plans: readonly CampPlan[] = [plan]): CampDayData {
  const serviceName = new Map((blocksOf(s.settings) ?? []).map((b) => [b.id, b.name]));
  const ctx: Ctx = {
    s,
    date,
    posts: postsOn(s.settings, date),
    alias: seatAlias(s.settings, s.settings.phase),
    serviceName,
    seatRow: seatRows(s, date, serviceName),
    cadreRows: cadreRowsOf(s, date),
  };
  const places = plan.items.filter(isPlace).map((item) => ({ item, name: nameOf(item), rows: placeRows(ctx, item) }));
  const all = places.flatMap((p) => p.rows.map((r) => ({ ...r, place: p.item.id })));
  const once = [...new Map(all.reverse().map((r) => [r.seat, r])).values()].reverse();
  const empty = once
    .filter((r) => r.name === null)
    .map(({ seat, service, label, spans, place }) => ({ seat, service, label, spans, place }));
  return {
    places,
    cuts: cutsOf(all, toMin(dutyStartOf(s.settings))),
    noPlace: noPlaceOf(ctx, plans),
    filled: once.length - empty.length,
    total: once.length,
    empty,
    cadre: [...ctx.cadreRows.values()].flat().map((r) => ({ seat: r.seat, name: r.name!, service: r.tag })),
  };
}

/** True when the man of the row stands in this piece of the strip. */
export function standsIn(row: Pick<SeatRow, 'spans'>, cut: Span): boolean {
  if (!row.spans.length) return true;
  // why: a piece that took in a short neighbour must not show the man who only has those few minutes
  return row.spans.some((s) => {
    const over = Math.min(s.end, cut.end) - Math.max(s.start, cut.start);
    return over >= Math.min(MIN_CUT, s.end - s.start, cut.end - cut.start) && over > 0;
  });
}

/** `off` = the place has duty that day but not at this hour; `none` = no duty that day. */
export type PlaceState = 'on' | 'empty' | 'off' | 'none';

/** The rows that stand at a place in one piece of the strip. */
export function atHour(place: PlaceDay, cut: Span): { state: PlaceState; rows: SeatRow[] } {
  const rows = place.rows.filter((r) => standsIn(r, cut));
  if (!place.rows.length) return { state: 'none', rows };
  if (!rows.length) return { state: 'off', rows };
  return { state: rows.some((r) => r.name === null) ? 'empty' : 'on', rows };
}

/** The app's clock: the calendar day and the minutes since its midnight. */
export interface Now {
  day: ISODate;
  min: number;
}

/** The piece of the strip that runs now; null on another day. */
export function cutNow(cuts: readonly Span[], date: ISODate, now: Now): Span | null {
  const min = (daysBetween(date, now.day) - 1) * DAY + now.min;
  return cuts.find((c) => min >= c.start && min < c.end) ?? null;
}

/** The duty day that runs now: before the change hour it is yesterday's. */
export const runningDay = (dutyStart: string, now: Now): ISODate =>
  now.min < toMin(dutyStart) ? addDays(now.day, -1) : now.day;

const two = (n: number) => String(n).padStart(2, '0');

/**
 * «14–16, 22–24, 06–08»: whole hours with no minutes when every time is a whole hour. `long` = «22:00–02:00».
 * Midnight at the end is «24» in the short form.
 */
export function hoursOf(spans: readonly Span[], long?: boolean): string {
  const short = !long && spans.every((s) => s.start % 60 === 0 && s.end % 60 === 0);
  const txt = (m: number, atEnd: boolean) => {
    const h = two(Math.floor(m / 60) % 24);
    if (short) return atEnd && h === '00' ? '24' : h;
    return h + ':' + two(m % 60);
  };
  return spans.map((s) => txt(s.start, false) + '–' + txt(s.end, true)).join(', ');
}

// «14» for a whole hour, «14:30» else; midnight at the end of a span is «24».
function clock(min: number, atEnd: boolean): string {
  const h = two(Math.floor(min / 60) % 24);
  if (min % 60) return `${h}:${two(min % 60)}`;
  return atEnd && h === '00' ? '24' : h;
}

/** «14–16» or «14:30–16»: the minutes of a time only when they are not 00. */
export const cutWords = (cut: Span): string => `${clock(cut.start, false)}–${clock(cut.end, true)}`;

/** «14–16, 22–24»; '' for the whole day. */
export const spanWords = (spans: readonly Span[]): string => spans.map(cutWords).join(', ');

// The next hours of a place from `from` on (else its first), with hours that touch joined.
function nextHours(rows: readonly SeatRow[], from: number): Span | undefined {
  const joined = rows
    .flatMap((r) => r.spans)
    .sort((a, b) => a.start - b.start)
    .reduce<Span[]>((out, s) => {
      const last = out[out.length - 1];
      if (!last || s.start > last.end) out.push({ ...s });
      else last.end = Math.max(last.end, s.end);
      return out;
    }, []);
  return joined.find((s) => s.start >= from) ?? joined[0];
}

/** The strong line of a label at one hour. `rows` = the rows of `atHour` for this `cut`. */
export function placeText(place: PlaceDay, rows: readonly SeatRow[], cut: Span): string {
  if (!place.rows.length) return '';
  if (!rows.length) {
    const next = nextHours(place.rows, cut.start);
    return next ? hoursOf([next], true) : '';
  }
  if (rows.some((r) => r.name === null)) return 'Κενή';
  const tags = [...new Set(rows.map((r) => r.tag))];
  if (tags.length >= 2 && tags.length <= 3) return tags.join(', ');
  if (rows.length >= 3) return rows.length + ' άτομα';
  return rows.map((r) => r.short).join(', ');
}

/** The strong line of a label for the whole day: «3 από 4»; '' for a place with no duty. */
export const dayText = (place: PlaceDay): string =>
  place.rows.length ? `${place.rows.filter((r) => r.name !== null).length} από ${place.rows.length}` : '';
