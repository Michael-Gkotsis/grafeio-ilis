// Duty statistics: totals per person, per kind, and per month.
//
// Purpose: `dutyStats` (cached per guards, log and holidays), `emptyStat`, `statOf`, `baseTotal`, `monthStats`,
//   `dutyMonths`, `rangeStats` (the duties of a range of days, for the page «Αναλύσεις»).
// Does NOT: order people (fairness.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: The previous duties (without a date) are added to the totals as the baseline, not to the calendar.
// Covering tests: test/duty-fairness.test.ts, test/rules.test.ts, test/duty-fuzz*.test.ts.
import { liveGuards } from './liveGuards';
import type { ISODate } from '../lib/dates';
import { dutyType } from './capability';
import { NO_LOG } from './dutyIndex';
import { onceDays, onceKeyOfCadre } from './dutyOnce';
import { handExtras, type HandX } from './dutyHand';
import { isHol } from './holidays';
import { postBy } from './posts';
import type { DutyKind } from '../model/duty';
import type { Guards } from '../model/dutyRules';
import type { DutyLog } from '../model/records';
import type { Cadre } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import type { AppState, Baseline } from '../model/state';

/**
 * Duty totals of one person. `log`: k = post, empty for a duty without a post (from Excel); `kind` = kind. `byKind`:
 * per kind, and per own duty («b:» + id, counts as its own); `log.t`: the own duty of the post.
 */
export interface DutyStat {
  byKind: Record<string, number>;
  total: number;
  hol: number;
  last: ISODate | null;
  lastHol: ISODate | null;
  /** `dy`: a duty with no post that is a seat of Δ/Υ (`SeatlessDuty.dy`). */
  log: { d: ISODate; k: string; kind: DutyKind; h: boolean; t?: string; dy?: true }[];
  // days with 2+ duties that count as 1 (state.dutyOnce): `total` already counts them once, `byKind` and `log` do not
  once?: ISODate[];
  // duties written by hand (state.dutyHand, core/duty/dutyHand.ts), without a date: all months together (`hand` per
  // fairness key, `handHol`) and per month (`handM`); they count in `total`, `hol` and `byKind`, NOT in `log`
  hand?: Record<string, number>;
  handHol?: number;
  handM?: Record<string, HandX>;
}

// Per duty calendar, duties without a post and holiday list: if the holidays change, the holidays of everyone are
// counted again.
const statsCache = new WeakMap<
  Guards,
  {
    hol: Settings['holidays'];
    off: Settings['holidaysOff'];
    yr: Settings['holidaysYearly'];
    log: DutyLog;
    st: Map<number, DutyStat>;
  }
>();

/** A person with no duties. */
export const emptyStat = (): DutyStat => ({ byKind: {}, total: 0, hol: 0, last: null, lastHol: null, log: [] });

/** Duty totals of everyone (`DutyStat`), cached per calendar, log and holiday lists. */
export function dutyStats(s: AppState): Map<number, DutyStat> {
  const guards = liveGuards(s); // not the seats of another set from today on
  const c = statsCache.get(guards);
  const log = s.dutyLog || NO_LOG;
  if (
    c &&
    c.hol === s.settings.holidays &&
    c.off === s.settings.holidaysOff &&
    c.yr === s.settings.holidaysYearly &&
    c.log === log
  )
    return withBaseline(s, withHand(s, withOnce(s, c.st)));
  const st = new Map<number, DutyStat>();
  const one = (pid: number, d: ISODate, k: string, kind: DutyKind, h: boolean, own?: string, dy?: true) => {
    let x = st.get(pid);
    if (!x) {
      x = emptyStat();
      st.set(pid, x);
    }
    x.byKind[kind] = (x.byKind[kind] || 0) + 1;
    x.total++;
    const t = k ? dutyType(s, k, kind) : own || kind;
    if (t !== kind) x.byKind[t] = (x.byKind[t] || 0) + 1;
    if (h) {
      x.hol++;
      x.lastHol = d;
    }
    x.last = d;
    const entry = t !== kind ? { d, k, kind, h, t } : { d, k, kind, h };
    x.log.push(dy ? { ...entry, dy } : entry);
  };
  for (const d of [...new Set([...Object.keys(guards), ...Object.keys(log)])].sort()) {
    const g = guards[d] || {};
    const h = isHol(s.settings, d);
    for (const k in g) {
      const post = postBy(s, k);
      if (post) one(g[k], d, k, post.kind, h);
    }
    for (const e of log[d] || []) one(e.pid, d, '', e.kind, h, e.t, e.dy);
  }
  statsCache.set(guards, {
    hol: s.settings.holidays,
    off: s.settings.holidaysOff,
    yr: s.settings.holidaysYearly,
    log,
    st,
  });
  return withBaseline(s, withHand(s, withOnce(s, st)));
}

// «Μετρά για 1»: the total of whoever answered «1» for a day with 2+ duties counts the day once. A separate copy per
// dutyOnce object (the counted base stays as it is).
const onceCache = new WeakMap<
  object,
  { from: Map<number, DutyStat>; cl: Cadre[] | undefined; out: Map<number, DutyStat> }
>();
function withOnce(s: AppState, st: Map<number, DutyStat>): Map<number, DutyStat> {
  const once = s.dutyOnce;
  if (!once) return st;
  const c = onceCache.get(once);
  if (c && c.from === st && c.cl === s.cadreList) return c.out;
  const out = new Map(st);
  let changed = false;
  const ids = new Map<string, number>();
  for (const cd of s.cadreList || []) if (cd.pid != null) ids.set(onceKeyOfCadre(cd.id), cd.pid);
  const whos = new Set(Object.values(once).flat());
  for (const w of whos) {
    const pid = w.startsWith('c:') ? ids.get(w) : Number(w);
    const x0 = pid != null ? st.get(pid) : undefined;
    if (!x0 || pid == null) continue;
    let cut = 0;
    const days: ISODate[] = [];
    for (const dd of onceDays(once, w)) {
      const k = x0.log.filter((e) => e.d === dd).length;
      if (k > 1) {
        cut += k - 1;
        days.push(dd);
      }
    }
    if (cut) {
      out.set(pid, { ...x0, total: x0.total - cut, once: days });
      changed = true;
    }
  }
  const r = changed ? out : st;
  onceCache.set(once, { from: st, cl: s.cadreList, out: r });
  return r;
}

// Duties of a month by hand (main #420): added to the totals, never to the log (no date); per kind as `one()` counts
// them (the kind, and for an own duty its key too). Cached per dutyHand object.
const handStCache = new WeakMap<
  object,
  { from: Map<number, DutyStat>; hx: Map<string, Map<number, HandX>>; out: Map<number, DutyStat> }
>();
function withHand(s: AppState, st: Map<number, DutyStat>): Map<number, DutyStat> {
  const hand = s.dutyHand;
  if (!hand || !Object.keys(hand).length) return st;
  const hx = handExtras(s);
  const c = handStCache.get(hand);
  if (c && c.from === st && c.hx === hx) return c.out;
  const out = new Map(st);
  const mine = new Map<number, DutyStat>();
  for (const [ym, rows] of hx)
    for (const [pid, h] of rows) {
      let x = mine.get(pid);
      if (!x) {
        const x0 = st.get(pid) || emptyStat();
        x = { ...x0, byKind: { ...x0.byKind }, hand: {}, handHol: 0, handM: {} };
        mine.set(pid, x);
        out.set(pid, x);
      }
      for (const [k, n] of Object.entries(h.byKind)) x.byKind[k] = (x.byKind[k] || 0) + n;
      for (const [k, n] of Object.entries(h.byKey)) x.hand![k] = (x.hand![k] || 0) + n;
      x.total += h.total;
      x.hol += h.hol;
      x.handHol! += h.hol;
      x.handM![ym] = h;
    }
  const r = mine.size ? out : st;
  handStCache.set(hand, { from: st, hx, out: r });
  return r;
}

// Previous duties (without a date) are added to the totals, not to the calendar; the result of `withBaseline` is cached
// per baseline object.
const baseCache = new WeakMap<object, { from: Map<number, DutyStat>; out: Map<number, DutyStat> }>();

/** Total of the previous duties (the baseline) without the holidays. */
export const baseTotal = (b: Baseline | undefined) =>
  b ? Object.entries(b).reduce((a, [k, n]) => a + (k === 'hol' ? 0 : n || 0), 0) : 0;

function withBaseline(s: AppState, st: Map<number, DutyStat>): Map<number, DutyStat> {
  const base = s.baseline;
  if (!base || !Object.keys(base).length) return st;
  const c = baseCache.get(base);
  if (c && c.from === st) return c.out;
  const out = new Map(st);
  for (const [id, b] of Object.entries(base)) {
    const pid = Number(id);
    const x0 = st.get(pid) || emptyStat();
    const x: DutyStat = { ...x0, byKind: { ...x0.byKind } };
    for (const [k, n] of Object.entries(b)) if (k !== 'hol' && n) x.byKind[k] = (x.byKind[k] || 0) + n;
    x.total += baseTotal(b);
    x.hol += b.hol || 0;
    out.set(pid, x);
  }
  baseCache.set(base, { from: st, out });
  return out;
}

/** `DutyStat` of one person (empty when there are none). */
export const statOf = (s: AppState, pid: number) => dutyStats(s).get(pid) || emptyStat();

/**
 * Duty check per month (`ym` = 'YYYY-MM'): only the duties dated inside the month, without the previous ones
 * (baseline).
 */
export function monthStats(st: Map<number, DutyStat>, ym: string): Map<number, DutyStat> {
  const out = new Map<number, DutyStat>();
  for (const [pid, x] of st) {
    let m: DutyStat | null = null;
    for (const e of x.log) {
      if (e.d.slice(0, 7) !== ym) continue;
      if (!m) {
        m = emptyStat();
        out.set(pid, m);
      }
      m.byKind[e.kind] = (m.byKind[e.kind] || 0) + 1;
      if (e.t) m.byKind[e.t] = (m.byKind[e.t] || 0) + 1;
      // «Μετρά για 1»: the 2nd duty of the day does not add to the total
      if (!(x.once && m.last === e.d && x.once.includes(e.d))) m.total++;
      if (e.h) {
        m.hol++;
        m.lastHol = e.d;
      }
      m.last = e.d;
      m.log.push(e);
    }
    const h = x.handM?.[ym]; // duties of the month by hand (no date: not in the log)
    if (h) {
      if (!m) {
        m = emptyStat();
        out.set(pid, m);
      }
      m.hand = h.byKey;
      m.handHol = h.hol;
      m.total += h.total;
      m.hol += h.hol;
      for (const k in h.byKind) m.byKind[k] = (m.byKind[k] || 0) + h.byKind[k];
    }
  }
  return out;
}

const lastDayOfMonth = (ym: string) => ym + '-' + String(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate());

/** One duty of the range added to `m`, with the same rules as `monthStats`. */
function addEntry(m: DutyStat, x: DutyStat, e: DutyStat['log'][number]) {
  m.byKind[e.kind] = (m.byKind[e.kind] || 0) + 1;
  if (e.t) m.byKind[e.t] = (m.byKind[e.t] || 0) + 1;
  if (!(x.once && m.last === e.d && x.once.includes(e.d))) m.total++;
  if (e.h) {
    m.hol++;
    m.lastHol = e.d;
  }
  m.last = e.d;
  m.log.push(e);
}

/** The hand totals of a month (no date) added to `m`. */
function addHandMonth(m: DutyStat, h: HandX) {
  const hand = { ...m.hand };
  for (const [k, n] of Object.entries(h.byKey)) hand[k] = (hand[k] || 0) + n;
  m.hand = hand;
  m.handHol = (m.handHol || 0) + h.hol;
  m.total += h.total;
  m.hol += h.hol;
  for (const k in h.byKind) m.byKind[k] = (m.byKind[k] || 0) + h.byKind[k];
}

/**
 * The duties of the days `from`..`to` of everybody who has one (the «Μετρά για 1» rule as in `monthStats`). The duties
 * written by hand have no date: the totals of a month count only when the WHOLE month is inside the range. The previous
 * duties (baseline, no date either) count only when `withBaseline` (the period «από την αρχή της σειράς»). For a whole
 * month and no baseline it equals `monthStats`.
 * @param from - ISODate, first day
 * @param to - ISODate, last day
 * @param st - `dutyStats(s)` when the caller already has it
 * @see test/tableview-equality.test.ts
 */
export function rangeStats(
  s: AppState,
  from: ISODate,
  to: ISODate,
  withBaseline: boolean,
  st: Map<number, DutyStat> = dutyStats(s),
): Map<number, DutyStat> {
  const out = new Map<number, DutyStat>();
  const of = (pid: number) => {
    let m = out.get(pid);
    if (!m) {
      m = emptyStat();
      out.set(pid, m);
    }
    return m;
  };
  for (const [pid, x] of st) {
    for (const e of x.log) if (e.d >= from && e.d <= to) addEntry(of(pid), x, e);
    for (const [ym, h] of Object.entries(x.handM || {}))
      if (ym + '-01' >= from && lastDayOfMonth(ym) <= to) addHandMonth(of(pid), h);
  }
  if (!withBaseline) return out;
  for (const [id, b] of Object.entries(s.baseline || {})) {
    const m = of(Number(id));
    for (const [k, n] of Object.entries(b)) if (k !== 'hol' && n) m.byKind[k] = (m.byKind[k] || 0) + n;
    m.total += baseTotal(b);
    m.hol += b.hol || 0;
  }
  return out;
}

/** The months that have duties (newest first). */
export const dutyMonths = (s: AppState): string[] =>
  [
    ...new Set(
      [
        ...Object.keys(s.guards).filter((d) => Object.keys(s.guards[d] || {}).length),
        ...Object.keys(s.dutyLog || {}).filter((d) => (s.dutyLog![d] || []).length),
      ].map((d) => d.slice(0, 7)),
    ),
  ]
    .sort()
    .reverse();
