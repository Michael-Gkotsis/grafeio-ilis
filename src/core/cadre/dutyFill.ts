// The auto-fill of the month for the duties of the cadre (phase 3b).
//
// Purpose: `autoFill` fills ONLY the empty places of the schedule of a month, day by day, and says what it put, what stays
//   empty and who got «+1». Candidate = a member of the group of the service who passes ALL restrictions (same rules as
//   `eligibility`, without the hard reasons). First pass: only people under their limit (with the carry); second pass: up to
//   limit + extra («+1 if needed»); else the place stays empty. Order of choice: fewer duties in the month (and soldier posts)
//   → on a weekend or holiday: fewer of them in the last 3 months and nobody who did one the week before → longest since the
//   last duty → the order of the hierarchy. Deterministic.
// Does NOT: touch an existing duty (by hand or automatic), the posts of the soldiers or the auto-fill of the soldiers; it
//   writes nothing (the screen sends one command, so one undo).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: main #345 (Michael, 17/11, a sergeant's proposal). Indexes are built once per run, so 60 members × 31 days stay fast
//   on the Atom.
// Covering test: test/cadre-duty-fill.test.ts.
import { addDays, weekday, type ISODate } from '../lib/dates';
import type { Cadre, CadreDuty, CadreDutyCfg, CadreDutyPerson, CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { type CadreOnly, type CadreSeatFill, cadreOnlyOf } from '../duty/cadreOnly';
import { isHol } from '../duty/holidays';
import { cadreStatusOn, orderedCadre } from './cadre';
import { dutyCfgOf, groupsOf, isOff, live, personOf, runsOn, svcLimitOf } from './dutyCfg';
import { svcOver } from './svcLimit';
import { measureBlocks, svcNight, type NightDuties } from './measures';
import { scheduleNights } from './nightDuties';
import { siBlock, stDoes } from './cadreWhoRules';
import { dutyIndex, monthLimit } from './dutyCount';
import { duByDay } from './dutyView';
import { daysOfMonth, monthIndex, shiftMonth, type MonthIndex } from './plan';
import { linkedSvc } from './seatLink';

/** A post of a «Μόνο στελέχη» service that got a member: written into the duties of the soldiers like a pick by hand. */
export interface SeatFill {
  date: ISODate;
  k: string;
  cid: string;
}

/**
 * The result of the auto-fill: `add` the duties to write, `empty` the places nobody could take, `extra` the «+1». With
 * «Μόνο στελέχη» services (Michael 24/11): `seats` the posts filled, `seatEmpty` the ones nobody could take, `seatExtra`
 * the «+1» among them; same fairness, limits and rest as the schedule, together, no two duties on one day.
 */
export interface AutoFillResult {
  add: Omit<CadreDuty, 'id'>[];
  empty: { date: ISODate; svc: string }[];
  extra: { cid: string; date: ISODate }[];
  seats?: SeatFill[];
  seatEmpty?: { date: ISODate; k: string }[];
  seatExtra?: SeatFill[];
}

/** What the run knows about one member: his count, his limit and the last day he served. */
interface FillMember {
  c: Cadre;
  p: CadreDutyPerson;
  done: number;
  hol: number;
  hol3: number | null;
  lim: number;
  extra: number;
  last: ISODate | '';
}

/** The state of one run. */
interface FillRun {
  s: AppState;
  ym: string;
  rest: number;
  index: MonthIndex;
  order: Map<string, number>;
  duties: ReturnType<typeof dutyIndex>;
  picked: Map<string, Set<ISODate>>;
  /** The days of the night duties this run put in, per member (measures with a night limit or a partner). */
  nightPicked: Map<string, ISODate[]>;
  nights: NightDuties;
  /** `cid|serviceId` → duties of a service with an own limit that this run put in. */
  svcTaken: Map<string, number>;
  members: Map<string, FillMember>;
  holMemo: Map<ISODate, boolean>;
  today: ISODate;
}

const busy = (r: FillRun, cid: string, d: ISODate): boolean => {
  const x = r.duties.get(cid)?.get(d);
  return !!(x && (x.roster.length || x.seat.length)) || !!r.picked.get(cid)?.has(d);
};

const holiday = (r: FillRun, d: ISODate): boolean => {
  let v = r.holMemo.get(d);
  if (v === undefined) {
    v = isHol(r.s.settings, d);
    r.holMemo.set(d, v);
  }
  return v;
};

/** The member's data, made the first time he is looked at. `last` is searched back up to 60 days from `today`. */
function memberOf(r: FillRun, c: Cadre): FillMember {
  let x = r.members.get(c.id);
  if (x) return x;
  const l = monthLimit(r.s, c, r.ym);
  let last: ISODate | '' = '';
  for (let k = 1; k <= 60 && !last; k++) if (busy(r, c.id, addDays(r.today, -k))) last = addDays(r.today, -k);
  x = { c, p: personOf(r.s, c.id), done: l.done, hol: l.hol, hol3: null, lim: l.effBase, extra: l.extra, last };
  r.members.set(c.id, x);
  return x;
}

/** Duties on weekends and holidays in the 3 months before, plus the ones of this month. */
function holidays3(r: FillRun, x: FillMember): number {
  if (x.hol3 == null) {
    let n = 0;
    const m = r.duties.get(x.c.id);
    if (m)
      for (let k = 1; k <= 3; k++) {
        const pm = shiftMonth(r.ym, -k);
        for (let i = 1; i <= daysOfMonth(pm); i++) {
          const d = pm + '-' + String(i).padStart(2, '0');
          const e = m.get(d);
          if (e && holiday(r, d)) n += e.roster.length + e.seat.length;
        }
      }
    x.hol3 = n;
  }
  return x.hol3 + x.hol;
}

/** Did he serve on a weekend or holiday in the 7 days before `d`? */
const recentHoliday = (r: FillRun, cid: string, d: ISODate): boolean => {
  for (let k = 1; k <= 7; k++) {
    const e = addDays(d, -k);
    if (holiday(r, e) && busy(r, cid, e)) return true;
  }
  return false;
};

/** Order of choice: negative when `a` goes before `b`. `h`: the day counts as weekend or holiday (fair holidays on). */
function compare(r: FillRun, a: FillMember, b: FillMember, h: boolean, d: ISODate): number {
  if (a.done !== b.done) return a.done - b.done;
  if (h) {
    const x = holidays3(r, a);
    const y = holidays3(r, b);
    if (x !== y) return x - y;
    const p = recentHoliday(r, a.c.id, d);
    const q = recentHoliday(r, b.c.id, d);
    if (p !== q) return p ? 1 : -1;
  }
  if (a.last !== b.last) return a.last < b.last ? -1 : 1;
  return (r.order.get(a.c.id) ?? 0) - (r.order.get(b.c.id) ?? 0);
}

/** A restriction of the person stops him doing service `v` on day `d`. */
const restricted = (p: CadreDutyPerson, v: CadreService, d: ISODate): boolean =>
  !!(
    p.noDow?.includes(weekday(d)) ||
    (p.none && live(p.none, d)) ||
    (p.only && live(p.only, d) && !p.only.services.includes(v.id)) ||
    (p.no24 && live(p.no24, d) && v.h24) ||
    p.skip?.includes(v.id) // PA.5
  );

/** Is he free on day number `i` (0-based) of the month: no «does not want», no status except «Υπηρεσία», no other duty, rested? */
function free(r: FillRun, x: FillMember, d: ISODate, i: number, v: CadreService): boolean {
  const id = x.c.id;
  if (r.index.noDuty.get(id)?.[i] || busy(r, id, d)) return false;
  if (r.index.cells.get(id)?.[i]) {
    const sa = cadreStatusOn(r.s, id, d);
    // PA.6a: «Σ.Ι. και καταστάσεις» may say «Ναι» for this service
    if (sa && sa.col !== 'yp' && !stDoes(r.s, sa.abs.kind, sa.col, v.id)) return false;
  }
  for (let k = 1; k <= r.rest; k++) if (busy(r, id, addDays(d, -k)) || busy(r, id, addDays(d, k))) return false;
  return true;
}

/**
 * The best of `ok` that is under `max(x)`, or undefined. On a weekend or holiday (sweep 17/11) «fewest duties first» locked into a
 * cycle and 2 of 7 members did all 8 weekends of February: now everybody who is within +1 duty of the least loaded one is in
 * the balance, and the one with fewer weekends and holidays in 3 months wins.
 */
function best(r: FillRun, ok: FillMember[], max: (x: FillMember) => number, h: boolean, d: ISODate) {
  const under = ok.filter((x) => x.done < max(x));
  const least = Math.min(...under.map((x) => x.done));
  const pool = h && under.length ? under.filter((x) => x.done <= least + 1) : under;
  const before = (a: FillMember, b: FillMember) => {
    const x = h ? holidays3(r, a) : 0;
    const y = h ? holidays3(r, b) : 0;
    return x !== y ? x - y : compare(r, a, b, h, d);
  };
  return pool.reduce<FillMember | undefined>((b, x) => (!b || before(x, b) < 0 ? x : b), undefined);
}

/** Takes one place of service `v` on day `d` (day number `i`); returns the member, or undefined when nobody can. */
function takePlace(r: FillRun, mem: Cadre[], v: CadreService, d: ISODate, i: number, h: boolean) {
  const ok = mem
    .filter((c) => !(v.offOnly && !isOff(r.s, c)))
    .map((c) => memberOf(r, c))
    .filter(
      (x) =>
        !restricted(x.p, v, d) &&
        !siBlock(r.s, x.c, v) && // PA.6a
        !measureBlocks(r.s, x.c.id, v, d, false, r.nights).length &&
        free(r, x, d, i, v),
    );
  // a service with its own limit («Λ/Υ ως 6») is limited only by it: no group limit, no «+1»
  if (svcLimitOf(v) != null) {
    const fits = ok.filter((m) => !svcOver(r.s, m.c.id, v, d, { extra: r.svcTaken.get(m.c.id + '|' + v.id) ?? 0 }));
    const x = best(r, fits, () => Infinity, h, d);
    return x ? { x, plus: false } : undefined;
  }
  const under = best(r, ok, (x) => x.lim, h, d);
  if (under) return { x: under, plus: false };
  const over = best(r, ok, (x) => x.lim + x.extra, h, d);
  return over ? { x: over, plus: true } : undefined;
}

/** The members of every group, in the order of the hierarchy. */
function groupMembers(s: AppState, people: Cadre[]): Map<string, Cadre[]> {
  const out = new Map<string, Cadre[]>();
  for (const c of people) {
    for (const g of groupsOf(personOf(s, c.id))) {
      const l = out.get(g);
      if (l) l.push(c);
      else out.set(g, [c]);
    }
  }
  return out;
}

/** The service of the schedule that a «Μόνο στελέχη» post counts as: `as`, else the first of the group; no days, no limit of people. */
export function seatService(cfg: CadreDutyCfg, co: CadreOnly): CadreService {
  const g = cfg.groups.find((x) => x.id === co.group);
  const v = g?.services.find((x) => x.id === co.as) || g?.services[0];
  return v
    ? { ...v, perDay: 1e6, days: undefined }
    : { id: '_seat', name: co.label, short: co.label, perDay: 1e6, h24: true, hkCol: '' };
}

/** Writes down that member `t.x` took a place on day `d`. */
function took(r: FillRun, t: { x: FillMember }, d: ISODate, v: CadreService): void {
  t.x.done++;
  if (svcLimitOf(v) != null) r.svcTaken.set(t.x.c.id + '|' + v.id, (r.svcTaken.get(t.x.c.id + '|' + v.id) ?? 0) + 1);
  if (holiday(r, d)) t.x.hol++;
  const ps = r.picked.get(t.x.c.id) || new Set<ISODate>();
  ps.add(d);
  r.picked.set(t.x.c.id, ps);
  if (svcNight(r.s.settings, v)) r.nightPicked.set(t.x.c.id, [...(r.nightPicked.get(t.x.c.id) || []), d]);
}

/** The night duties of the schedule and of this run, so the fill sees what it has just put. */
function runNights(s: AppState): Pick<FillRun, 'nights' | 'nightPicked'> {
  const base = scheduleNights(s);
  const picked = new Map<string, ISODate[]>();
  const nights: NightDuties = {
    month: (cid, ym, d, svc) =>
      base.month(cid, ym, d, svc) + (picked.get(cid)?.filter((x) => x.startsWith(ym)).length ?? 0),
    on: (cid, d) => base.on(cid, d) || !!picked.get(cid)?.includes(d),
  };
  return { nights, nightPicked: picked };
}

/**
 * Fills the empty places of the duties of the cadre for month `ym`. `opts.fairHol` overrides the setting «Δίκαιες ΣΚ/αργίες».
 * `opts.only` = only that day; `opts.seatsOnly` = only the «Μόνο στελέχη» posts (what the auto-fill of a day of the soldiers
 * asks for). Same data gives the same result. Existing duties are never touched.
 * @see test/cadre-duty-fill.test.ts
 * @see test/cadre-service.test.ts
 */
export function autoFill(
  s: AppState,
  ym: string,
  opts: { fairHol?: boolean; only?: ISODate; seatsOnly?: boolean } = {},
): AutoFillResult {
  const cfg = dutyCfgOf(s.settings);
  const fairHol = opts.fairHol ?? cfg.fairHol;
  const people = orderedCadre(s.cadreList || []).filter((c) => c.active);
  const index = monthIndex(s, ym);
  const r: FillRun = {
    s,
    ym,
    rest: cfg.rest,
    index,
    order: new Map(people.map((c, i) => [c.id, i])),
    duties: dutyIndex(s),
    picked: new Map(),
    ...runNights(s),
    svcTaken: new Map(),
    members: new Map(),
    holMemo: new Map(),
    today: ym + '-01',
  };
  const [by, groups] = [duByDay(s, ym), groupMembers(s, people)];
  const out: AutoFillResult = { add: [], empty: [], extra: [] };
  const seats: SeatFill[] = [];
  const seatEmpty: { date: ISODate; k: string }[] = [];
  const seatExtra: SeatFill[] = [];
  const co = cadreOnlyOf(s.settings);
  const seatsBy = new Map<string, { k: string; svc: CadreService }[]>();
  for (const [k, v] of co) seatsBy.set(v.group, [...(seatsBy.get(v.group) || []), { k, svc: seatService(cfg, v) }]);
  const linkedBy = new Map<string, string[]>();
  for (const k of co.keys()) {
    const sv = linkedSvc(s.settings, k);
    if (sv) linkedBy.set(sv.id, [...(linkedBy.get(sv.id) || []), k]);
  }
  const first = opts.only ? Number(opts.only.slice(8)) : 1;
  const last = opts.only ? first : index.days.length;
  for (let i = first; i <= last; i++) {
    const d = ym + '-' + String(i).padStart(2, '0');
    const h = fairHol && holiday(r, d);
    // the «last duty» of everybody moves to the day before when he served on it
    if (i > 1) for (const x of r.members.values()) if (busy(r, x.c.id, addDays(d, -1))) x.last = addDays(d, -1);
    r.today = d;
    for (const g of cfg.groups) {
      for (const v of opts.seatsOnly ? [] : g.services.filter((v) => runsOn(v, d))) {
        // a «Μόνο στελέχη» post tied to this service is one of its places (the pass over the posts fills it); posts that already have an entry (via) count already
        const have = by.get(d + '|' + v.id) || [];
        const lk = (linkedBy.get(v.id) || []).filter((k) => !have.some((x) => x.via === k)).length;
        const missing = v.perDay - have.length - lk;
        for (let slot = 0; slot < missing; slot++) {
          const t = takePlace(r, groups.get(g.id) || [], v, d, i - 1, h);
          if (!t) {
            out.empty.push({ date: d, svc: v.id });
            continue;
          }
          out.add.push({ date: d, svc: v.id, cid: t.x.c.id, auto: true });
          if (t.plus) out.extra.push({ cid: t.x.c.id, date: d });
          took(r, t, d, v);
        }
      }
      // the posts of the «Μόνο στελέχη» services of this group, after its services: only the empty ones
      for (const sp of seatsBy.get(g.id) || []) {
        if (s.guards[d]?.[sp.k]) continue;
        const t = takePlace(r, groups.get(g.id) || [], sp.svc, d, i - 1, h);
        if (!t) {
          seatEmpty.push({ date: d, k: sp.k });
          continue;
        }
        seats.push({ date: d, k: sp.k, cid: t.x.c.id });
        if (t.plus) seatExtra.push({ date: d, k: sp.k, cid: t.x.c.id });
        took(r, t, d, sp.svc);
      }
    }
    // a post of a group that does not exist any more stays empty
    for (const [k, v] of co)
      if (!cfg.groups.some((x) => x.id === v.group) && !s.guards[d]?.[k]) seatEmpty.push({ date: d, k });
  }
  return co.size ? { ...out, seats, seatEmpty, seatExtra } : out;
}

/**
 * The cadre-only posts of one day for the auto-fill of the soldiers (`fillDay`): only the empty posts, with the rules and
 * the fairness of the schedule. The caller (a command) hands this function to `fillDay`.
 * @see test/cadre-service.test.ts
 */
export function fillSeats(s: AppState, date: ISODate): CadreSeatFill {
  const r = autoFill(s, date.slice(0, 7), { only: date, seatsOnly: true });
  const co = cadreOnlyOf(s.settings);
  return {
    put: (r.seats || []).map((x) => ({ k: x.k, cid: x.cid })),
    empty: (r.seatEmpty || []).map((x) => ({ k: x.k, group: co.get(x.k)?.group || '' })),
    extra: (r.seatExtra || []).map((x) => ({ k: x.k, cid: x.cid })),
  };
}
