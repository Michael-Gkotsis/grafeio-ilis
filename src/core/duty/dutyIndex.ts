// The duty index: the dates each person has a duty, and the month limit built on it.
//
// Purpose: `dutyIndex` / `dutyIndexOf` (person to dates), `seatlessOn` (duty without a post, from Excel), `monthDuties`
//   / `monthBlock` / `monthTxt` (the «2 από 4 τον μήνα» limit of the cadre and the ΕΠΟΠ/ΟΒΑ).
// Does NOT: apply the rest and numbering rules (dutyCheck.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: The rules must not scan the whole history for every question, so the dates are indexed per person once per
//   guards object. `NO_LOG` is the one shared empty log, so the caches stay keyed by identity.
// Covering tests: test/rules.test.ts, test/cadre-duty.test.ts, test/epop.test.ts.
import { cadreOn, cadreOutText } from '../people/strengthDay';
import { liveGuards } from './liveGuards';
import { dm, type ISODate } from '../lib/dates';
import { cadreAbsOn, cadreOf, isEpop, personMap } from './indexes';
import type { Guards } from '../model/dutyRules';
import type { UserLists } from '../model/lists';
import type { Person } from '../model/person';
import type { DutyLog } from '../model/records';
import type { AppState } from '../model/state';
import { sideOfListed } from '../people/rankSide';
import { cadreAbsOf } from '../people/kinds';
import type { Cadre } from '../model/cadreRecord';
import { onceDays, onceKeyOfCadre, onceKeyOfPid } from './dutyOnce';
import { handMonth } from './dutyHand';

// Once per person and lists: the fill asks it for every person at every post, and isEpop reads the rank and the lists
// (check 25/11).
const limitedCache = new WeakMap<Person, { lists: UserLists | undefined; isLimited: boolean }>();

/** Has a monthly limit: a cadre member, or an ΕΠΟΠ/ΟΒΑ soldier. Cached per person object and lists object. */
export const limited = (p: Person, lists?: UserLists): boolean => {
  const hit = limitedCache.get(p);
  if (hit && hit.lists === lists) return hit.isLimited;
  const isLimited = !!p.cid || isEpop(p, lists);
  limitedCache.set(p, { lists, isLimited });
  return isLimited;
};

/**
 * The duties of the month of `date` without the day itself: the days he has a duty, from the calendar and from Excel.
 * `withDay` counts the day too (the card counts «today»; in the picker and in the limit the day being chosen does not
 * count).
 */
export function monthDuties(
  s: AppState,
  date: ISODate,
  pid: number,
  idx?: Map<number, Set<ISODate>>,
  withDay = false,
): number {
  const ds = (idx || dutyIndexOf(s)).get(pid);
  const ym = date.slice(0, 7);
  let n = 0;
  if (ds) for (const d of ds) if ((withDay || d !== date) && d.slice(0, 7) === ym) n++;
  // every duty counts (@decision Michael 26/11): a day with 2 counts 2; «Μετρά για 1» (state.dutyOnce) makes it 1 below
  const multi = ds ? multiIndex(liveGuards(s), s.dutyLog || NO_LOG).get(pid) : undefined;
  if (multi) for (const [d, k] of multi) if ((withDay || d !== date) && d.slice(0, 7) === ym) n += k - 1;
  // a cadre member: the duties of the cadre schedule count too (Michael 17/11: «μετρούν μαζί»), as in cadre/dutyRoster monthCount
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  if (c && s.cadreDuties)
    for (const x of s.cadreDuties)
      if (x.cid === c.id && !x.via && (withDay || x.date !== date) && x.date.slice(0, 7) === ym) n++;
  if (s.dutyOnce) n -= onceCut(s, date, pid, c, ds, multi, withDay);
  return n + handMonth(s, ym, pid); // duties of the month written by hand (no date, main #420)
}

// «Μετρά για 1»: how many duties the answered days of the month take away (a day with k duties counts 1, so k - 1).
function onceCut(
  s: AppState,
  date: ISODate,
  pid: number,
  c: Cadre | undefined,
  ds: Set<ISODate> | undefined,
  multi: Map<ISODate, number> | undefined,
  withDay: boolean,
): number {
  const who = c ? onceKeyOfCadre(c.id) : pid > 0 ? onceKeyOfPid(pid) : null;
  if (!who) return 0;
  const ym = date.slice(0, 7);
  let cut = 0;
  for (const d of onceDays(s.dutyOnce, who)) {
    if (d.slice(0, 7) !== ym || (!withDay && d === date)) continue;
    // the duties of that day (posts and the cadre schedule): when 2 or more, they count 1
    let k = ds?.has(d) ? multi?.get(d) || 1 : 0;
    if (c && s.cadreDuties) for (const x of s.cadreDuties) if (x.cid === c.id && !x.via && x.date === d) k++;
    if (k > 1) cut += k - 1;
  }
  return cut;
}

/** The monthly limit of a cadre member in a soldiers' post: `base` asks for confirmation, `extra` is the «if needed» one. */
export interface SeatLimit {
  base: number;
  extra: number;
  src: 'monthMax' | 'own' | 'cat';
}
const cfgNum = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);

/**
 * ONE monthly limit for a cadre member in a soldiers' post (Michael 24/11), from the two that existed apart: his own
 * `monthMax` first (no extra), then the personal limit of the cadre schedule (`cadreDutyOf.limit`, with the extra of
 * the category), last the base of the category (officers 3, NCOs 4, extra 1). The defaults are the same as in
 * core/cadre/dutyCfg.ts (test/duty-limit.test.ts compares them); they live here because core/cadre depends on core/duty.
 * @see test/duty-limit.test.ts
 */
export function cadreSeatLimit(s: Pick<AppState, 'settings' | 'cadreDutyOf'>, c: Cadre): SeatLimit {
  const cat = sideOfListed(s.settings.lists, c) === 'off' ? 'off' : 'nco';
  const raw = s.settings.cadreDuty?.limits?.[cat];
  const extra = cfgNum(raw?.extra, 1);
  if (c.monthMax) return { base: c.monthMax, extra: 0, src: 'monthMax' };
  const own = s.cadreDutyOf?.[c.id]?.limit;
  if (typeof own === 'number' && Number.isFinite(own) && own >= 0) return { base: Math.floor(own), extra, src: 'own' };
  return { base: cfgNum(raw?.base, cat === 'off' ? 3 : 4), extra, src: 'cat' };
}

/** «3» or «3+1»: the limit as the screens show it. */
export const seatLimitTxt = (l: SeatLimit) => l.base + (l.extra ? '+' + l.extra : '');

/**
 * The monthly limit: «limit reached" if this day would exceed it (asks for confirmation, like every rule). Returns the
 * reason, or null.
 */
export function monthBlock(s: AppState, date: ISODate, pid: number, idx?: Map<number, Set<ISODate>>): string | null {
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  if (c) {
    if (!cadreOn(c, date)) return c.active ? 'Στέλεχος: ' + cadreOutText(c) : 'Στέλεχος εκτός δύναμης';
    // a cadre member with a status that day (leave, exemption, ΕΥ…): only «Υπηρεσία εντός στρατοπέδου» lets him serve
    const a = cadreAbsOn(s, c.id, date);
    const k = a && cadreAbsOf(a.kind, s.settings.lists);
    if (k && k[2] && k[2] !== 'yp')
      return 'Στέλεχος: ' + k[1] + ' ' + dm(a!.from) + (a!.to !== a!.from ? '–' + dm(a!.to) : '');
    const l = cadreSeatLimit(s, c);
    const n = monthDuties(s, date, pid, idx);
    return n >= l.base ? 'Έφτασε το όριο του μήνα: ' + n + ' από ' + seatLimitTxt(l) + ' υπηρεσίες' : null;
  }
  const p = personMap(s.people).get(pid);
  const max = p?.monthMax;
  if (!p || !max || !limited(p, s.settings.lists)) return null;
  const n = monthDuties(s, date, pid, idx);
  return n >= max ? 'Έφτασε το όριο του μήνα: ' + n + ' από ' + max + ' υπηρεσίες' : null;
}

/**
 * The text «2 από 4 τον μήνα» for the picker and the card (`withDay`: the card counts today's duty too).
 * @decision Michael 3/11: the card counts today's duty.
 */
export function monthTxt(s: AppState, date: ISODate, p: Person, withDay = false): string {
  if (!limited(p, s.settings.lists)) return '';
  const n = monthDuties(s, date, p.id, undefined, withDay);
  return p.monthMax ? n + ' από ' + p.monthMax + ' τον μήνα' : n + ' τον μήνα';
}

const idxCache = new WeakMap<Guards, WeakMap<DutyLog, Map<number, Set<ISODate>>>>();

/** The one shared empty duty log, so the caches keyed by log keep one entry. */
export const NO_LOG: DutyLog = {};

/**
 * The dates of duty per person, so that the rules do not scan the whole history. Together with the duties without a
 * post (from Excel), for the rest and the holidays.
 */
export function dutyIndex(guards: Guards, log: DutyLog = NO_LOG): Map<number, Set<ISODate>> {
  let byLog = idxCache.get(guards);
  if (!byLog) {
    byLog = new WeakMap();
    idxCache.set(guards, byLog);
  }
  let m = byLog.get(log);
  if (m) return m;
  m = new Map();
  const add = (id: number, d: ISODate) => {
    if (!m!.has(id)) m!.set(id, new Set());
    m!.get(id)!.add(d);
  };
  for (const d in guards) for (const k in guards[d]) add(guards[d][k], d);
  for (const d in log) for (const e of log[d]) add(e.pid, d);
  byLog.set(log, m);
  return m;
}

/** `dutyIndex` of a state. */
export const dutyIndexOf = (s: AppState) => dutyIndex(liveGuards(s), s.dutyLog || NO_LOG);

// Days with 2 or more duties of the same person (unit: 2nd duty, or by hand): how many on each day. Usually empty.
// `dutyIndex` keeps only DAYS (a Set); «Μετρά για 1» (dutyOnce.ts) and the month limit need the count too.
const multiCache = new WeakMap<Guards, WeakMap<DutyLog, Map<number, Map<ISODate, number>>>>();

/** Per person, the days with 2+ duties (posts and duties without a post) and how many. Cached per guards and log. */
function multiIndex(guards: Guards, log: DutyLog): Map<number, Map<ISODate, number>> {
  let byLog = multiCache.get(guards);
  if (!byLog) {
    byLog = new WeakMap();
    multiCache.set(guards, byLog);
  }
  const hit = byLog.get(log);
  if (hit) return hit;
  const m = new Map<number, Map<ISODate, number>>();
  const day = (d: ISODate, g: Record<string, number> | undefined, l: DutyLog[string] | undefined) => {
    const c = new Map<number, number>();
    if (g) for (const k in g) c.set(g[k], (c.get(g[k]) || 0) + 1);
    if (l) for (const e of l) c.set(e.pid, (c.get(e.pid) || 0) + 1);
    for (const [pid, n] of c) {
      if (n < 2) continue;
      let x = m.get(pid);
      if (!x) {
        x = new Map();
        m.set(pid, x);
      }
      x.set(d, n);
    }
  };
  for (const d in guards) day(d, guards[d], log[d]);
  for (const d in log) if (!guards[d]) day(d, undefined, log[d]);
  byLog.set(log, m);
  return m;
}

/** The «Μετρά για 1» key of a person: a soldier his number, a cadre member 'c:' + id (also for his post number). */
export function onceWho(s: Pick<AppState, 'cadreList'>, pid: number): string | null {
  if (pid > 0) return onceKeyOfPid(pid);
  const c = pid < 0 ? cadreOf(s, pid) : undefined;
  return c ? onceKeyOfCadre(c.id) : null;
}

/** The duty without a post (from Excel) of a person on a day. */
export const seatlessOn = (s: AppState, date: ISODate, pid: number) =>
  (s.dutyLog?.[date] || []).find((e) => e.pid === pid);
