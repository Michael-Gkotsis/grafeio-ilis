// Fairness order: how the auto-fill ranks the people for a day.
//
// Purpose: `Fair` (the numbers of one person), `fairOf`, `fairMap`, `fairKey`, `fairCompare`, `seedRank` (tie break),
//   `availDays`, `newcomerAvg`.
// Does NOT: filter by the rules (dutyCheck.ts) or pick a post (autofill.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: Holiday and weekend order, weekday order and the correction for the days a person could not serve are one
//   comparison, shared by the auto-fill, «Επόμενος» and «Γιατί αυτός;».
// Covering tests: test/duty-fairness.test.ts, test/rotation.test.ts, test/duty-fuzz*.test.ts.
import { liveGuards } from './liveGuards';
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import { dutyType } from './capability';
import { NO_LOG } from './dutyIndex';
import { baseTotal, type DutyStat, dutyStats, statOf } from './dutyStats';
import { dutyPool, personMap } from './indexes';
import { loadOf, type Weights, weightsOf } from './dutyWeight';
import { noDutyYet } from './noDutyYet';
import { type FillPlan, planAdj } from './monthPlan';
import { postsOf } from './posts';
import { statusesOf } from './statuses';
import type { Post } from '../model/duty';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { TYPES } from '../model/status';
import { live, noDutyOf } from '../people/kinds';

/**
 * Deterministic tie-break number for a person on a day (FNV-1a hash of `date:pid`): the same day gives the same
 * suggestion, not an alphabetical one.
 */
export function seedRank(date: ISODate, pid: number): number {
  let h = 2166136261;
  const str = date + ':' + pid;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * The fairness numbers of one person for one day. `share`: how many duties are due to him up to the day (days he could
 * serve x the rate of the strength); `adj`: the correction of the weekday order in days (`fairMap`).
 */
export interface Fair {
  /** The NUMBER of duties, and of them on weekends/holidays. Never weighted. */
  total: number;
  hol: number;
  /** The same weighted (`dutyWeight.ts`): only with the rule on and some weight not 1. The order reads these. */
  load?: number;
  loadHol?: number;
  /** `share` in weight. */
  loadShare?: number;
  byKind: Record<string, number>;
  byType: Record<string, number>;
  lastBefore: ISODate;
  lastHolBefore: ISODate;
  avg?: true;
  share?: number;
  adj?: number;
  rr?: number;
}

/**
 * The day a man starts from the average (`rules.newAvg`): the day he came into strength (`inOn`) or the day after a group
 * exception «Χωρίς υπηρεσία ως…» with `fresh` ends (PR 2.4, Michael 8/12: only when the rule is on); the later one wins.
 * @param fresh count the `fresh` exceptions (pass `rules.newAvg`: with the rule off nothing changes in his count)
 * @returns the day, or `undefined` for a man who always was there
 */
export function startOn(p: Pick<Person, 'inOn' | 'skips'> | undefined, fresh: boolean): ISODate | undefined {
  let d = p?.inOn;
  if (fresh) for (const k of p?.skips || []) if (k.fresh && (!d || addDays(k.to, 1) > d)) d = addDays(k.to, 1);
  return d;
}

const newAvgIdx = new WeakMap<Map<number, DutyStat>, WeakMap<Person[], Map<ISODate, { hol: number; total: number }>>>();

type NewAvg = { hol: number; total: number };
// the weighted average of the newcomers of one `NewAvg` (weights change without the totals changing)
const newLoadIdx = new WeakMap<NewAvg, WeakMap<Weights, { load: number; loadHol: number }>>();

function newcomerLoad(s: AppState, w: Weights, inOn: ISODate, key: NewAvg): { load: number; loadHol: number } {
  let m = newLoadIdx.get(key);
  if (!m) newLoadIdx.set(key, (m = new WeakMap()));
  let r = m.get(w);
  if (!r) {
    const peers = dutyPool(s).filter((q) => !((startOn(q, true) || '') >= inOn));
    const all = peers.map((q) =>
      loadOf(
        w,
        dutyStats(s).get(q.id),
        s.baseline?.[q.id],
        (d) => d < inOn,
        (on) => on < inOn,
      ),
    );
    const n = all.length || 1;
    r = { load: all.reduce((a, x) => a + x.load, 0) / n, loadHol: all.reduce((a, x) => a + x.loadHol, 0) / n };
    m.set(w, r);
  }
  return r;
}

// The newcomers start from the average (`rules.newAvg`): whoever came into strength on day `inOn` (new ΕΣΣΟ, transfer)
// counts as if he had done as many holidays and duties as the average of the others in the order who were already there
// on that day (without `inOn`, or with an older `inOn`): only their duties before `inOn` and their baseline. Once per
// `inOn` day, for all the newcomers (kept with the totals and the order).
// @decision Michael 1/11: newcomers start from the average.
function newcomerAvg(s: AppState, inOn: ISODate): { hol: number; total: number } {
  const stats = dutyStats(s),
    pool = dutyPool(s);
  let byPool = newAvgIdx.get(stats);
  if (!byPool) {
    byPool = new WeakMap();
    newAvgIdx.set(stats, byPool);
  }
  let byDay = byPool.get(pool);
  if (!byDay) {
    byDay = new Map();
    byPool.set(pool, byDay);
  }
  let r = byDay.get(inOn);
  if (!r) {
    let n = 0,
      hol = 0,
      total = 0;
    for (const q of pool) {
      const qs = startOn(q, true);
      if (qs && qs >= inOn) continue;
      n++;
      const b = s.baseline?.[q.id];
      if (b) {
        total += baseTotal(b);
        hol += b.hol || 0;
      }
      // by hand (main #420): the months written before the newcomer came
      for (const h of Object.values(stats.get(q.id)?.handM || {}))
        if (h.on < inOn) {
          total += h.total;
          hol += h.hol;
        }
      const sx = stats.get(q.id);
      let cd = '';
      for (const e of sx?.log || []) {
        if (e.d >= inOn) break;
        if (!sx!.once || e.d !== cd || !sx!.once.includes(e.d)) total++; // «Μετρά για 1»: 2nd duty of the day
        cd = e.d;
        if (e.h) hol++;
      }
    }
    r = { hol: n ? hol / n : 0, total: n ? total / n : 0 };
    byDay.set(inOn, r);
  }
  return r;
}

// Duties of the month by hand (main #420, no date): in the totals and per kind, not in «last before».
function addHand(f: Fair, st: DutyStat) {
  for (const h of Object.values(st.handM || {})) {
    for (const [k, n] of Object.entries(h.byKind)) f.byKind[k] = (f.byKind[k] || 0) + n;
    f.total += h.total;
    f.hol += h.hol;
  }
  for (const [k, n] of Object.entries(st.hand || {})) f.byType[k] = (f.byType[k] || 0) + n;
}

/** The fairness numbers of a person for a day: counts all the duties except the day itself. */
export function fairOf(s: AppState, pid: number, date: ISODate): Fair {
  const st = statOf(s, pid);
  const f: Fair = { total: 0, hol: 0, byKind: {}, byType: {}, lastBefore: '', lastHolBefore: '' };
  let cd = ''; // «Μετρά για 1»: the 2nd duty of the same day does not add to the total
  for (const e of st.log) {
    if (e.d === date) continue;
    const kind = e.kind;
    const ty = dutyType(s, e.k, kind);
    if (!st.once || e.d !== cd || !st.once.includes(e.d)) f.total++;
    cd = e.d;
    f.byKind[kind] = (f.byKind[kind] || 0) + 1;
    f.byType[ty] = (f.byType[ty] || 0) + 1;
    if (ty !== kind && ty.startsWith('b:')) f.byKind[ty] = (f.byKind[ty] || 0) + 1;
    if (e.h) {
      f.hol++;
      if (e.d < date && e.d > f.lastHolBefore) f.lastHolBefore = e.d;
    }
    if (e.d < date && e.d > f.lastBefore) f.lastBefore = e.d;
  }
  const b = s.baseline?.[pid];
  if (b) {
    for (const [k, n] of Object.entries(b))
      if (k !== 'hol' && n) {
        f.byKind[k] = (f.byKind[k] || 0) + n;
        f.byType[k] = (f.byType[k] || 0) + n;
      }
    f.total += baseTotal(b);
    f.hol += b.hol || 0;
  }
  if (st.hand) addHand(f, st);
  const w = weightsOf(s);
  if (w)
    Object.assign(
      f,
      loadOf(
        w,
        st,
        b,
        (d) => d !== date,
        () => true,
      ),
    );
  if (s.rules.newAvg && pid > 0) {
    const inOn = startOn(personMap(s.people).get(pid), true);
    if (inOn && inOn <= date) {
      const a = newcomerAvg(s, inOn);
      f.total += a.total;
      f.hol += a.hol;
      if (w) {
        const l = newcomerLoad(s, w, inOn, a);
        f.load! += l.load;
        f.loadHol! += l.loadHol;
      }
      f.avg = true;
    }
  }
  return f;
}

/** The total that people are compared on in the order: the kind of the post, or the own duty itself («b:» + id). */
export const fairKey = (s: AppState, x: Pick<Post, 'k' | 'kind'>): string => {
  const t = dutyType(s, x.k, x.kind);
  return t.startsWith('b:') ? t : x.kind;
};

// A day as a number (for subtractions); without a day: very old.
const dayNum = (d: ISODate | undefined) => (d ? Date.parse(d) / 864e5 : -1e6);

/**
 * The duty days that are «due» (Michael, 1/11): every day from `from` up to the day before `date`, without the days
 * he could not serve (leave, hospital, ΕΥ, ΣΤΕΠ…; not out/ΔΝ, not a pending penalty), without overlaps.
 * `fairMap` passes the first duty of the calendar (or the `inOn` of the newcomer, unless he starts from the average).
 * @decision Michael 1/11: the days that are due.
 * @see test/duty-fairness.test.ts
 */
export function availDays(s: AppState, pid: number, from: ISODate, date: ISODate): number {
  const n = daysBetween(from, date) - 1;
  if (n <= 0) return 0;
  const last = addDays(date, -1);
  const iv: [number, number][] = [];
  for (const x of statusesOf(live(s), pid)) {
    if (!noDutyOf(x, s.settings.lists) || TYPES[x.type].cat === 'out' || x.pending) continue;
    const a = x.from > from ? x.from : from,
      b = x.open || x.to >= date ? last : x.to;
    if (a <= b) iv.push([dayNum(a), dayNum(b)]);
  }
  iv.sort((p, q) => p[0] - q[0]);
  let off = 0,
    end = -Infinity;
  for (const [a, b] of iv) {
    if (b <= end) continue;
    off += b - Math.max(a, end + 1) + 1;
    end = b;
  }
  return Math.max(0, n - off);
}

/**
 * Tie-break key `rr` for the men with no duty yet: a round over the rooms in list order (his place inside his room in
 * `s.people`, then the room number); a man with no room comes after all the rooms, by list order. Once per fill.
 * @decision Michael 8/12: with no history the first fill spreads the duties over the rooms in list order (P-034).
 */
function roundRank(s: AppState, fair: Map<number, Fair & { pid: number }>) {
  const seen = new Map<number, number>();
  let i = 0;
  for (const p of s.people) {
    const f = fair.get(p.id);
    const place = seen.get(p.room ?? -1) || 0;
    seen.set(p.room ?? -1, place + 1);
    i++;
    if (f && noDutyYet(s, p.id)) f.rr = p.room == null ? 1e9 + i : place * 1e4 + p.room;
  }
}

/**
 * The fairness order for a day: the numbers of everybody and, on a weekday, the correction «how many are due» (Michael,
 * 1/11). The order «oldest last duty» leaves the ones who had a leave or a status behind in the total: `adj` = days of
 * the post x (total - due), as +-2, added to the last duty. Whoever did fewer than are due enters earlier, whoever did
 * more later. `L` = the people in the order per post (how many days each one waits).
 * With a plan of the month (`planFor`) the look-ahead correction is added too (`planAdj`); only the order changes, no rule.
 * @decision Michael 1/11: the correction «how many are due».
 * @decision Michael 3/12: look-ahead in the month, «ίδιος αριθμός για όλους» (main #508, #522).
 */
export function fairMap(
  s: AppState,
  people: Person[],
  date: ISODate,
  plan?: FillPlan | null,
): Map<number, Fair & { pid: number }> {
  const fair = new Map(people.map((p) => [p.id, { ...fairOf(s, p.id, date), pid: p.id }]));
  if (!fair.size) return fair;
  roundRank(s, fair);
  let start = date;
  const live = liveGuards(s);
  for (const d in live) if (d < start && Object.keys(live[d]).length) start = d;
  const dl = s.dutyLog || NO_LOG;
  for (const d in dl) if (d < start && dl[d].length) start = d;
  const pm = personMap(s.people);
  const av = new Map<number, number>();
  let sumT = 0,
    sumL = 0,
    sumA = 0;
  for (const f of fair.values()) {
    const inOn = startOn(pm.get(f.pid), !!s.rules.newAvg);
    const from = inOn && inOn > start && !f.avg ? inOn : start;
    const a = availDays(s, f.pid, from, date);
    av.set(f.pid, a);
    sumT += f.total;
    sumL += f.load ?? 0;
    sumA += a;
  }
  if (!sumA) return fair;
  const r = sumT / sumA;
  const L = fair.size / (postsOf(s.settings).length || 1);
  for (const f of fair.values()) {
    f.share = r * av.get(f.pid)!;
    if (f.load !== undefined) f.loadShare = (sumL / sumA) * av.get(f.pid)!;
    f.adj = L * Math.max(-2, Math.min(2, (f.load ?? f.total) - (f.loadShare ?? f.share)));
  }
  if (plan) planAdj(s, fair, date, plan, L);
  return fair;
}

// Two men with no duty yet and the same `adj` differ by float noise (~1e-11) in the day difference: that is a tie.
const noise = (a: Fair, b: Fair, w: number) => (a.rr !== undefined && b.rr !== undefined && Math.abs(w) < 1e-6 ? 0 : w);

/**
 * The comparison of two people for a day (`h` = holiday or weekend) and a kind of post: the fairness order, and a
 * seeded tie-break.
 */
export function fairCompare(h: boolean, kind: string, date: ISODate) {
  const seed = new Map<number, number>();
  const sr = (pid: number) => {
    let v = seed.get(pid);
    if (v === undefined) {
      v = seedRank(date, pid);
      seed.set(pid, v);
    }
    return v;
  };
  return (a: Fair & { pid: number }, b: Fair & { pid: number }) =>
    // weekday (Michael, 17/10): first the days without duty (corrected with the ones that are due), then the total,
    // then the holidays; weekend / holiday: the holidays
    (h
      ? (a.loadHol ?? a.hol) - (b.loadHol ?? b.hol) || a.lastHolBefore.localeCompare(b.lastHolBefore)
      : noise(a, b, dayNum(a.lastBefore) + (a.adj || 0) - dayNum(b.lastBefore) - (b.adj || 0)) ||
        (a.load ?? a.total) - (b.load ?? b.total) ||
        (a.loadHol ?? a.hol) - (b.loadHol ?? b.hol)) ||
    (a.byKind[kind] || 0) - (b.byKind[kind] || 0) ||
    (a.rr ?? sr(a.pid)) - (b.rr ?? sr(b.pid));
}
