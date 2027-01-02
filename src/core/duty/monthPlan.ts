// The look-ahead of the auto-fill over a month (main #508, #522): the plan of the month (an equal target for everybody,
// up to the days each one can serve) and the correction it adds to the fairness order of a day.
// Purpose: `monthPlan(s, dates)`, `planFor(s, date)` (the plan of the month of a day, cached) and `planAdj` (used by
//   `fairMap` when it gets a plan).
// Does NOT: place anybody or change a rule; only the order of the fairness changes (fairness.ts, autofill.ts, nextFor.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: a fill day by day does not know that later a few people will hold all the seats (e.g. when a group leaves for a
//   leave): the ones who stay have already done their share and reach the limit, while the ones who leave did few.
// Covering test: test/month-plan.test.ts.
import { dayGuards } from './liveGuards';
import { addDays, type ISODate } from '../lib/dates';
import { cadreOnlyOf } from './cadreOnly';
import { type Weights, weightsOf } from './dutyWeight';
import { dutyPool } from './indexes';
import { dutyBlock } from './leaveHours';
import { fixedIds, postsOn } from './posts';
import { isUnarmed } from './unarmed';
import { capBlock } from './whoDoes';
import { wishNo } from './wishes';
import type { Post } from '../model/duty';
import type { Rules } from '../model/dutyRules';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import type { Status } from '../model/status';
import { live } from '../people/kinds';
import { leavingBlock } from '../people/leaving';

/** The month: the dates, and for each soldier the target and the days of the month he can serve. */
export interface FillPlan {
  dates: ISODate[];
  /** `target` = duties (a count); `loadTarget` = the same in weight, only when the weights count. */
  m: Map<number, { target: number; loadTarget?: number; days: ISODate[] }>;
}

// Per day: how many seats the soldiers fill, and one post of each group with the same checks (service, kind, weapon, hours).
function seatDays(s: AppState, dates: ISODate[], fx: Set<number>) {
  const fk = s.settings.fixed || {};
  const co = cadreOnlyOf(s.settings);
  const day = new Map<ISODate, { n: number; cls: Post[]; sn: number; sc: Post[] }>();
  for (const d of dates) {
    const ps = postsOn(s.settings, d).filter((x) => !co.has(x.k) && !(fk[x.k] && fx.has(fk[x.k]!)));
    const cls = new Map<string, Post>();
    for (const x of ps) {
      const key = [x.block, x.kind, x.armed, x.hrs, x.rot, x.cyc].join('|');
      if (!cls.has(key)) cls.set(key, x);
    }
    // «Αυστηρά άοπλη» seats (main #527): their own groups, without the weapon in the key (always unarmed)
    const sp = ps.filter((x) => x.only);
    const sc = new Map<string, Post>();
    for (const x of sp) {
      const key = [x.block, x.kind, x.hrs, x.rot, x.cyc].join('|');
      if (!sc.has(key)) sc.set(key, x);
    }
    day.set(d, { n: ps.length, cls: [...cls.values()], sn: sp.length, sc: [...sc.values()] });
  }
  return day;
}

/**
 * The plan of a month: the days each soldier can serve (statuses and their hours, exceptions, duty capability, Σ.Ι.,
 * leaving the strength) and an equal target for everybody, up to the days each one can serve. The permanent Λ/Υ-Δ/Υ
 * and the «Μόνο στελέχη» seats do not count.
 * @returns null for fewer than 2 days, without soldiers, or when there are too few people for the seats (everybody
 *   does as many as he can: there is nothing to share, the order stays as always).
 * @decision Michael 3/12: «ίδιος αριθμός για όλους», in every fill (one day, ΠΣΚ, «Συμπλήρωση μήνα», «Επόμενος»).
 * @see test/month-plan.test.ts
 */
export function monthPlan(s: AppState, dates: ISODate[]): FillPlan | null {
  if (dates.length < 2) return null;
  const fx = fixedIds(s);
  const people = dutyPool(s).filter((p) => !fx.has(p.id));
  if (!people.length) return null;
  const st = live(s);
  const lists = s.settings.lists;
  const day = seatDays(s, dates, fx);
  const m: FillPlan['m'] = new Map();
  const free = new Map<ISODate, number>();
  for (const p of people) {
    const days: ISODate[] = [];
    for (const d of dates) {
      if (leavingBlock(s, d, p.id)) continue;
      if (day.get(d)!.cls.some((x) => !dutyBlock(st, d, p.id, x, lists) && !capBlock(s, d, p.id, x))) {
        days.push(d);
        free.set(d, (free.get(d) || 0) + 1);
      }
    }
    m.set(p.id, { target: 0, days });
  }
  // seats that can be filled: up to the people who can serve that day
  let seats = 0;
  for (const d of dates) seats += Math.min(day.get(d)!.n, free.get(d) || 0);
  // the most each one can do: his days, with the rest between (rest 1 = one day in two)
  const most = (e: { days: ISODate[] }) => e.days.length / ((s.rules.restDays || 0) + 1);
  let cap = 0;
  for (const e of m.values()) cap += most(e);
  if (cap <= seats) return null;
  const { share, covered } = strictShare(s, dates, day, people, most, m);
  seats -= covered;
  // equal target λ, up to the most each one can do: Σ min(most, λ) = seats (bisection); an unarmed person: the most he
  // can do minus his share of the «Αυστηρά άοπλη» seats
  let lo = 0,
    hi = dates.length;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    let sum = 0;
    for (const [id, e] of m) sum += Math.min(most(e) - (share.get(id) || 0), mid);
    if (sum > seats) hi = mid;
    else lo = mid;
  }
  for (const [id, e] of m) e.target = Math.min(most(e), (share.get(id) || 0) + lo);
  const w = weightsOf(s);
  if (w) {
    const mean = meanWeight(s, dates, free, w);
    for (const e of m.values()) e.loadTarget = e.target * mean;
  }
  return { dates, m };
}

// The mean weight of the seats the plan shares (each day: its seats, up to the people who can serve).
function meanWeight(s: AppState, dates: ISODate[], free: Map<ISODate, number>, w: Weights): number {
  const fx = fixedIds(s);
  const fk = s.settings.fixed || {};
  const co = cadreOnlyOf(s.settings);
  let weight = 0,
    seats = 0;
  for (const d of dates) {
    const ps = postsOn(s.settings, d).filter((x) => !co.has(x.k) && !(fk[x.k] && fx.has(fk[x.k]!)));
    const n = Math.min(ps.length, free.get(d) || 0);
    if (!n) continue;
    weight += (ps.reduce((a, x) => a + w.key(x.k), 0) / ps.length) * n;
    seats += n;
  }
  return seats ? weight / seats : 1;
}

/**
 * «Αυστηρά άοπλη» duty (main #527): its seats count apart. Each day the seats free unarmed people can cover (the fewer
 * of the seats and the free unarmed) are shared equally among the unarmed (same method, with the rest); the equal
 * target λ is solved on the other seats, and the target of an unarmed person = his share + λ (up to the most he can
 * do). Without such a duty: no share, nothing covered (the plan as before).
 * @decision Michael 3/12: armed = last choice in such a duty.
 */
function strictShare(
  s: AppState,
  dates: ISODate[],
  day: ReturnType<typeof seatDays>,
  people: Person[],
  most: (e: { days: ISODate[] }) => number,
  m: FillPlan['m'],
): { share: Map<number, number>; covered: number } {
  const share = new Map<number, number>();
  if (!dates.some((d) => day.get(d)!.sn)) return { share, covered: 0 };
  const st = live(s);
  const lists = s.settings.lists;
  const sdays = new Map<number, number>();
  let covered = 0;
  for (const d of dates) {
    const { sn, sc } = day.get(d)!;
    if (!sn) continue;
    const free = people.filter(
      (p) =>
        !leavingBlock(s, d, p.id) &&
        isUnarmed(s, d, p.id) &&
        sc.some((x) => !dutyBlock(st, d, p.id, x, lists) && !capBlock(s, d, p.id, x)),
    );
    covered += Math.min(sn, free.length);
    for (const p of free) sdays.set(p.id, (sdays.get(p.id) || 0) + 1);
  }
  const rest = (s.rules.restDays || 0) + 1;
  let a = 0,
    b = dates.length;
  for (let i = 0; i < 40; i++) {
    const mid = (a + b) / 2;
    let sum = 0;
    for (const n of sdays.values()) sum += Math.min(n / rest, mid);
    if (sum > covered) b = mid;
    else a = mid;
  }
  for (const [id, n] of sdays) share.set(id, Math.min(n / rest, a, most(m.get(id)!)));
  return { share, covered };
}

// The plan does not depend on the seats (only on people, statuses, capabilities, settings, rules): once per month while
// these do not change, and a fill of many days finds it ready.
const planIdx = new WeakMap<
  Status[],
  {
    people: Person[];
    caps: AppState['caps'];
    own: AppState['ownFields'];
    settings: Settings;
    rules: Rules;
    m: Map<string, FillPlan | null>;
  }
>();

/**
 * The plan of the month of `date` ('YYYY-MM-DD'), cached per month while people, statuses, capabilities, settings and
 * rules stay the same objects.
 * @see test/month-plan.test.ts
 */
export function planFor(s: AppState, date: ISODate): FillPlan | null {
  let c = planIdx.get(s.statuses);
  if (
    !c ||
    c.people !== s.people ||
    c.caps !== s.caps ||
    c.own !== s.ownFields ||
    c.settings !== s.settings ||
    c.rules !== s.rules
  ) {
    c = { people: s.people, caps: s.caps, own: s.ownFields, settings: s.settings, rules: s.rules, m: new Map() };
    planIdx.set(s.statuses, c);
  }
  const ym = date.slice(0, 7);
  if (c.m.has(ym)) return c.m.get(ym)!;
  const dates: ISODate[] = [];
  for (let d = ym + '-01'; d.slice(0, 7) === ym; d = addDays(d, 1)) dates.push(d);
  const p = monthPlan(s, dates);
  c.m.set(ym, p);
  return p;
}

// Same unit as `adj`: days of the post (L) per duty, as +-PLAN_MAX.
const PLAN_MAX = 4;

/**
 * The look-ahead correction of the fairness order on `date`: need = how many are missing up to the target, rem = the
 * days he can serve from that day to the end of the month. Whoever needs more than the mean rate (u) in the days left
 * to him (e.g. he leaves for a leave later) enters earlier, whoever needs fewer later. It is added to the «how many are
 * due» correction (all months), it does not replace it: the fairness between months stays as it was.
 * @param L the people in the order per post, as in `fairMap`.
 */
export function planAdj(
  s: AppState,
  fair: Map<number, { pid: number; adj?: number }>,
  date: ISODate,
  plan: FillPlan,
  L: number,
): void {
  const w = weightsOf(s);
  const done = new Map<number, number>();
  for (const d of plan.dates) {
    const g = dayGuards(s, d);
    if (g) for (const k in g) done.set(g[k], (done.get(g[k]) || 0) + (w ? w.key(k) : 1));
  }
  const rows: { f: { adj?: number }; need: number; rem: number }[] = [];
  let need = 0,
    rem = 0;
  for (const f of fair.values()) {
    const e = plan.m.get(f.pid);
    if (!e) continue;
    let r = 0;
    // a «no duty» day is not counted as left to him, so he gets his share on the other days
    for (const d of e.days) if (d >= date && !wishNo(s, d, f.pid)) r++;
    const n = (e.loadTarget ?? e.target) - (done.get(f.pid) || 0);
    rows.push({ f, need: n, rem: r });
    if (r) {
      need += Math.max(0, n);
      rem += r;
    }
  }
  const u = rem ? need / rem : 0;
  for (const x of rows) x.f.adj = (x.f.adj || 0) - L * Math.max(-PLAN_MAX, Math.min(PLAN_MAX, x.need - x.rem * u));
}
