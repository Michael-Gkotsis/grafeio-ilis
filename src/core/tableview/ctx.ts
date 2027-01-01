// The working data of one question: the state, the period, the people and what is kept so that it is computed once.
//
// Purpose: `Ctx` (whole question), `DayCtx` (one day, with the same counters as the screens through `metricsOf`),
//   `absencesOf`, `strengthIds`.
// Does NOT: define columns or rows.
// Owner layer: core/tableview (pure).
// Why: a month of a table asks each day once; the duty statistics and the absences are made once per question.
// Covering test: test/tableview-equality.test.ts, test/tableview-perf.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { Person } from '../model/person';
import { TYPES, type Status } from '../model/status';
import { metricOf } from '../reports/metricLookup';
import { vctx, type VCtx, type VSet } from '../reports/valueCtx';
import { strengthAt } from '../duty/presence';
import { strengthOn } from '../duty/indexes';
import { dutyStats, rangeStats, type DutyStat } from '../duty/dutyStats';
import { noDutySet } from '../duty/whoDoes';
import { isAway, live } from '../people/kinds';
import { countedPeople } from './countBase';
import type { Period } from './period';
import type { CountWho, When } from './types';

/** The soldier ids of a set of person keys ('p12'); keys of cadre are left out. */
export const idsOf = (v: VSet): Set<number> => {
  const out = new Set<number>();
  for (const k of v) if (k.startsWith('p')) out.add(Number(k.slice(1)));
  return out;
};

/** One day of the question. */
export class DayCtx {
  private v: VCtx | null = null;
  private memo = new Map<string, unknown>();
  /** @param given - the context of a form for the same day: its moment and its state (dayMetrics.ts) */
  constructor(
    readonly c: Ctx,
    readonly d: ISODate,
    given: VCtx | null = null,
  ) {
    this.v = given;
  }
  /** The measuring context of `metricsOf` for this day (now today, the ΗΚΑΙ hour on other days). */
  get vc(): VCtx {
    if (!this.v) {
      const { s, when } = this.c;
      this.v = vctx(s, this.d, strengthAt(s.rules, this.d, when.today, when.now), when.today);
    }
    return this.v;
  }
  /** Computes `f` once for this day. */
  once<T>(k: string, f: () => T): T {
    if (!this.memo.has(k)) this.memo.set(k, f());
    return this.memo.get(k) as T;
  }
  /** The soldiers of a set measure of the catalogue of values tables. */
  set(metricId: string): Set<number> {
    return this.once('s:' + metricId, () => {
      const m = metricOf(this.vc.s, metricId);
      return m ? idsOf(m.fn(this.vc) as VSet) : new Set<number>();
    });
  }
  /** The size of a set measure (cadre keys too), or the number itself when the measure returns one. */
  size(metricId: string): number | null {
    return this.once('z:' + metricId, () => {
      const m = metricOf(this.vc.s, metricId);
      if (!m) return null;
      const v = m.fn(this.vc);
      return typeof v === 'number' ? v : (v as VSet).size;
    });
  }
  /** A number measure of the catalogue. */
  num(metricId: string): number | null {
    return this.once('n:' + metricId, () => {
      const m = metricOf(this.vc.s, metricId);
      return m ? (m.fn(this.vc) as number) : null;
    });
  }
}

/** Who passes the `who` of a table (pass.ts). */
export interface Passing {
  on(d: ISODate): Set<number>;
  ok(pid: number, d: ISODate): boolean;
}

/** What a step of a period takes over from its whole question (split.ts). */
export interface CtxOpts {
  /** The same soldiers as the whole question, and no previous duties (they have no date). */
  like?: Ctx;
  /** The day columns that are made over `days`. */
  fold?: { cols: ReadonlySet<string>; days: ISODate[] };
  /** The table also, or only, counts the cadre. */
  count?: CountWho;
}

/** The people of the lines: the soldiers in the strength, with the cadre when the table counts them. */
function everyone(s: AppState, ref: ISODate, count?: CountWho): Person[] {
  if (!count) return strengthOn(s, ref);
  return countedPeople(s, ref, count === 'all' ? strengthOn(s, ref) : []);
}

/** One question. */
export class Ctx {
  private readonly days: Map<ISODate, DayCtx>;
  private memo = new Map<string, unknown>();
  /** Every soldier by id. */
  readonly byId: Map<number, Person>;
  /** Who is counted besides the usual soldiers; undefined = soldiers. */
  readonly counted?: CountWho;
  /** Everybody in the strength on the reference day (the office mean is theirs). With `counted`, see countPeople.ts. */
  readonly strength: Person[];
  /** The soldiers of `strength` who pass `who`: the rows and the base of the period numbers. */
  readonly base: Person[];
  /** The `who` of the table; null when it has none. */
  readonly pass: Passing | null;
  constructor(
    readonly s: AppState,
    readonly period: Period,
    readonly when: When,
    passOf: ((c: Ctx) => Passing) | null = null,
    private readonly opts: CtxOpts = {},
  ) {
    const like = opts.like;
    // a day of the period counts the same in a step of it: the counted days are kept once
    this.days = like ? like.days : new Map();
    this.byId = like ? like.byId : new Map(s.people.map((p) => [p.id, p]));
    this.counted = like ? like.counted : opts.count;
    this.strength = like ? like.strength : everyone(s, period.ref, this.counted);
    this.pass = passOf ? passOf(this) : null;
    this.base = like
      ? like.base
      : this.pass
        ? this.strength.filter((p) => this.pass!.ok(p.id, period.ref))
        : this.strength;
  }
  /** The days a day column is made over, instead of the reference day (null: the reference day). */
  daysOf(colId: string): ISODate[] | null {
    return this.opts.fold?.cols.has(colId) ? this.opts.fold.days : null;
  }
  /** The number of soldiers of a set of the day `d` (only those who pass `who`). */
  count(set: Set<number>, d: ISODate): number {
    const on = this.pass?.on(d);
    return on ? [...set].reduce((n, id) => n + (on.has(id) ? 1 : 0), 0) : set.size;
  }
  day(d: ISODate): DayCtx {
    let x = this.days.get(d);
    if (!x) {
      x = new DayCtx(this, d);
      this.days.set(d, x);
    }
    return x;
  }
  once<T>(k: string, f: () => T): T {
    if (!this.memo.has(k)) this.memo.set(k, f());
    return this.memo.get(k) as T;
  }
  /** The duty statistics of everybody (all dates). */
  get stats(): Map<number, DutyStat> {
    return this.once('stats', () => dutyStats(this.s));
  }
  /** The duties of the period, by soldier. */
  get range(): Map<number, DutyStat> {
    return this.once('range', () =>
      rangeStats(
        this.s,
        this.period.from,
        this.period.to,
        !this.opts.like && this.s.settings.essos?.from === this.period.from,
        this.stats,
      ),
    );
  }
  /** True when the man has «Καμία υπηρεσία». */
  noDuty(pid: number): boolean {
    return noDutySet(this.s, pid);
  }
  /** Duties of a man in the period. */
  duties(pid: number): number {
    return this.range.get(pid)?.total ?? 0;
  }
  /** Mean duties of everybody in the strength who does duties, filtered or not (null when there is none). */
  get meanDuty(): number | null {
    return this.once('mean', () => {
      const doers = this.strength.filter((p) => !this.noDuty(p.id));
      return doers.length ? doers.reduce((t, p) => t + this.duties(p.id), 0) / doers.length : null;
    });
  }
  /** The absences of every soldier (no exits, no pending, no notes), with open records running to the end of the period. */
  get absences(): Map<number, Status[]> {
    return this.once('abs', () => absencesOf(this.s, this.period.to));
  }
}

/**
 * The absences (away from the camp, not an exit or ΔΝ) of each soldier. A record with no end runs to `until` (the end of
 * the period): the app does not know a later day.
 */
export function absencesOf(s: AppState, until: ISODate): Map<number, Status[]> {
  const out = new Map<number, Status[]>();
  const lists = s.settings.lists;
  for (const x of live(s)) {
    if (x.pending || TYPES[x.type].cat === 'out' || !isAway(x, lists)) continue;
    const st = x.open ? { ...x, to: until < x.from ? x.from : until } : x;
    const l = out.get(x.pid);
    if (l) l.push(st);
    else out.set(x.pid, [st]);
  }
  return out;
}
