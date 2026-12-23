// «Ευεργετικά Μέτρα» (PA.4): when an own measure of the unit stops a cadre member from a service on a day.
//
// Purpose: `measureBlocks` (the ONE function the cadre eligibility, the fill and the carry call), `memberEnd` (the last day of
//   a member's measure), `measureHolds`, `svcEndMin` (when a service ends) and `monthsEnd`.
// Does NOT: know the four built-in measures (`none`, `only`, `no24`, `noDow` of `CadreDutyPerson`; their rules stay in
//   dutyEligible.ts, dutyFill.ts and dutyAvail.ts), write anything, or block by itself: the eligibility reasons are warnings.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: Michael 15/12 chose an own list of measures. A measure ends by itself the day after its last day, like a medical
//   record; with no own measure every function here returns at once, so the fill is the same as before.
// @decision Michael 15/12: «ends after HH:MM» uses the end of the service: a 24-hour service ends at the start of the cycle
//   (`settings.dutyStart`) of the NEXT day; a service tied to a «Μόνο στελέχη» post ends when the post ends; any other
//   service has no known end, so this part never stops it.
// Covering test: test/pa4-measures-core.test.ts.
import { addDays, dmy, weekday, type ISODate } from '../lib/dates';
import type { CadreService } from '../model/cadreRecord';
import type { Measure, MeasureStops, MemberMeasure } from '../model/measures';
import type { Settings } from '../model/settings';
import { dutyStartOf } from '../model/settingsAccess';
import { toMin } from '../model/shifts';
import type { AppState } from '../model/state';
import { cadreOnlyOf } from '../duty/cadreOnly';
import { holOf } from '../duty/holidays';
import { postSpan, postsOf } from '../duty/posts';
import { readMemberMeasures } from './measureRead';
import { allMeasures, isReadyId, NIGHT_FROM, NIGHT_TO, PRIVATE_MEASURE } from './readyMeasures';
import { linkedSvc } from './seatLink';
import { daysOfMonth } from './plan';

/** One measure that stops a member: its id, its name and the words for the reason list. */
export interface MeasureHit {
  mid: string;
  name: string;
  text: string;
}

/**
 * The day before the same day `n` months after `from`: 01/03 + 6 months = 31/08. A day that does not exist in the later
 * month moves to its last day (31/08 + 6 = 28/02, so the end is 27/02).
 * @param from - ISODate, the first day of the measure
 * @param n - whole months, 1 or more
 */
export function monthsEnd(from: ISODate, n: number): ISODate {
  const t = +from.slice(0, 4) * 12 + (+from.slice(5, 7) - 1) + n;
  const ym = Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
  const day = Math.min(+from.slice(8, 10), daysOfMonth(ym));
  return addDays(ym + '-' + String(day).padStart(2, '0'), -1);
}

/** The last day of a member's measure (null = no end): the `to` that was written, else the end the length of the measure gives. */
export function memberEnd(m: Pick<Measure, 'length'> | undefined, mm: MemberMeasure): ISODate | null {
  if (mm.to) return mm.to;
  return m?.length.t === 'months' ? monthsEnd(mm.from, m.length.n) : null;
}

/** Does the measure of the member hold on day `d` (its first and its last day count)? */
export const measureHolds = (end: ISODate | null, from: ISODate, d: ISODate): boolean =>
  from <= d && (end === null || d <= end);

const endIdx = new WeakMap<Settings, Map<string, number | null>>();
/**
 * When a service ends, in minutes from the midnight of the day it starts (1440 and more = the next day). A 24-hour service
 * ends at the cycle start of the next day; a service tied to a «Μόνο στελέχη» post ends when that post ends (the latest
 * one). null = the schedule has no hours for it.
 */
export function svcEndMin(st: Settings, svc: CadreService): number | null {
  let m = endIdx.get(st);
  if (!m) {
    m = new Map();
    endIdx.set(st, m);
  }
  if (m.has(svc.id)) return m.get(svc.id) ?? null;
  const ends = postsOf(st)
    .filter((p) => cadreOnlyOf(st).has(p.k) && linkedSvc(st, p.k)?.id === svc.id)
    .map((p) => postSpan(p).end)
    .filter((e): e is number => e != null);
  const r = ends.length ? Math.max(...ends) : svc.h24 ? toMin(dutyStartOf(st)) + 1440 : null;
  m.set(svc.id, r);
  return r;
}

const nightIdx = new WeakMap<Settings, Map<string, boolean>>();
/** Do the minutes `start`…`end` (from the midnight of the duty day) touch the night hours? */
function touchesNight(start: number, end: number): boolean {
  const from = toMin(NIGHT_FROM);
  const to = toMin(NIGHT_TO) + 1440;
  return [-1440, 0, 1440].some((k) => start < to + k && end > from + k);
}

/** Does a post touch the night (22:00–06:00)? false when its hours are not known. */
export function postNight(p: Parameters<typeof postSpan>[0]): boolean {
  const { start, end } = postSpan(p);
  return start != null && end != null && touchesNight(start, end);
}

/**
 * Is this a night service? A 24-hour one always; else by the hours of the «Μόνο στελέχη» posts tied to it; a service
 * with no known hours is not.
 */
export function svcNight(st: Settings, svc: CadreService): boolean {
  let m = nightIdx.get(st);
  if (!m) {
    m = new Map();
    nightIdx.set(st, m);
  }
  const hit = m.get(svc.id);
  if (hit !== undefined) return hit;
  const r =
    svc.h24 || postsOf(st).some((p) => cadreOnlyOf(st).has(p.k) && linkedSvc(st, p.k)?.id === svc.id && postNight(p));
  m.set(svc.id, r);
  return r;
}

/** The night duties a caller knows of. Without it `nightMax` and `pairNight` are not judged. */
export interface NightDuties {
  /** Night duties of `cid` in month `ym`, without the one being judged (service `svc` on day `d`). */
  month(cid: string, ym: string, d: ISODate, svc: string): number;
  /** Does `cid` have a night duty on day `d`? */
  on(cid: string, d: ISODate): boolean;
}

/** Does `stops` keep a member off service `svc` on day `d`? Without a service only the parts that need none count. */
function stopsOn(st: Settings, stops: MeasureStops, svc: CadreService | undefined, d: ISODate): boolean {
  if (stops.all || stops.dows?.includes(weekday(d)) || (stops.holidays && holOf(st, d))) return true;
  if (!svc) return false;
  if (stops.except && !stops.except.includes(svc.id)) return true;
  if (stops.h24 && svc.h24) return true;
  if (stops.night && svcNight(st, svc)) return true;
  if (stops.endsAfter) {
    const end = svcEndMin(st, svc);
    if (end !== null && end > toMin(stops.endsAfter)) return true;
  }
  return false;
}

type Partners = Map<string, { owner: string; mm: MemberMeasure }[]>;
const partnerIdx = new WeakMap<object, Partners>();
const NO_PARTNERS: Partners = new Map();
/** Partner id → the measures of OTHER members that name him. */
function partnersOf(of: AppState['cadreDutyOf']): Partners {
  if (!of) return NO_PARTNERS;
  let m = partnerIdx.get(of);
  if (m) return m;
  m = new Map();
  for (const [owner, p] of Object.entries(of))
    for (const mm of readMemberMeasures(p?.measures))
      if (mm.with && mm.with !== owner) m.set(mm.with, [...(m.get(mm.with) || []), { owner, mm }]);
  partnerIdx.set(of, m);
  return m;
}

/** One measure that applies to the member: the record, the partner (pair rule) and whether he only is the partner. */
interface Applied {
  mm: MemberMeasure;
  partner?: string;
  other?: boolean;
}

/** Does the night rule of `stops` (month limit, partner) keep the member off a night service on `d`? */
function nightStops(
  st: Settings,
  m: Measure,
  a: Applied,
  cid: string,
  svc: CadreService | undefined,
  d: ISODate,
  nights: NightDuties | undefined,
): boolean {
  const max = a.other ? undefined : m.stops.nightMax;
  const pair = m.stops.pairNight ? a.partner : undefined;
  if (!nights || !svc || (max === undefined && !pair) || !svcNight(st, svc)) return false;
  if (max !== undefined && nights.month(cid, d.slice(0, 7), d, svc.id) >= max) return true;
  return !!pair && nights.on(pair, d);
}

/** The words of one hit. A ready measure (health data) says only «Ευεργετικό μέτρο»: no name, no reason, no day. */
function hitOf(m: Measure, mm: MemberMeasure, end: ISODate | null, other: boolean): MeasureHit {
  if (isReadyId(m.id)) return { mid: m.id, name: PRIVATE_MEASURE, text: PRIVATE_MEASURE };
  const why = !other && mm.why ? ' (' + mm.why + ')' : '';
  return {
    mid: m.id,
    name: m.name,
    text: PRIVATE_MEASURE + ' «' + m.name + '»' + why + (end ? ' ως ' + dmy(end) : ''),
  };
}

const NO_HITS: MeasureHit[] = [];
/**
 * The measures (ready or own) that stop member `cid` from service `svc` on day `d` (empty = none). A measure holds from
 * its first day to its last (`memberEnd`); the day after it no longer stops anyone. An unknown measure id is ignored.
 * Hidden measures still stop the members who have them.
 * @param s - the state (settings and the options of the members)
 * @param cid - the id of the cadre member
 * @param svc - the service; missing = only the parts that need no service (`all`, weekdays, holidays) count
 * @param d - ISODate, the day of the duty
 * @param serviceOnly - PA.5: leave out the parts of a measure that depend on the weekday or a holiday (`dows`, `holidays`), so the
 *   result says only «this measure stops him from this service on every day»
 * @param nights - the night duties, for `nightMax` and `pairNight`; without it they are not judged
 */
export function measureBlocks(
  s: Pick<AppState, 'settings' | 'cadreDutyOf'>,
  cid: string,
  svc: CadreService | undefined,
  d: ISODate,
  serviceOnly = false,
  nights?: NightDuties,
): MeasureHit[] {
  const mine = s.cadreDutyOf?.[cid]?.measures;
  const theirs = partnersOf(s.cadreDutyOf).get(cid);
  if (!mine?.length && !theirs) return NO_HITS;
  const all = allMeasures(s.settings.measures);
  const applied: Applied[] = [
    ...readMemberMeasures(mine).map((mm) => ({ mm, partner: mm.with })),
    ...(theirs || []).map(({ owner, mm }) => ({ mm, partner: owner, other: true })),
  ];
  const hits: MeasureHit[] = [];
  for (const a of applied) {
    const m = all.find((x) => x.id === a.mm.mid);
    if (!m || (a.other && !m.stops.pairNight)) continue;
    const end = memberEnd(m, a.mm);
    if (!measureHolds(end, a.mm.from, d)) continue;
    const stops = serviceOnly ? { ...m.stops, dows: undefined, holidays: undefined } : m.stops;
    // the partner of the record gets only the pair rule
    const plain = !a.other && stopsOn(s.settings, stops, svc, d);
    if (plain || nightStops(s.settings, m, a, cid, svc, d, nights))
      hits.push(hitOf(m, a.mm, end, !!a.other));
  }
  return hits.length ? hits : NO_HITS;
}
