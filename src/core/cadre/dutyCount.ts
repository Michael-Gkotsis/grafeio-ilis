// Duties of the cadre: what each member did on each day, the count of a month, the limit and the carry.
//
// Purpose: `dutyIndex` (the duties of every member per day: the schedule and the posts of the soldiers together),
//   `monthCount`, `plannedMonths` and `monthLimit` (limit of the month with the carry from the month before).
// Does NOT: say who may do a duty (dutyEligible.ts) or write anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: the duties by hand on the posts of the soldiers and the duties of the schedule count together, so one index
//   serves the screen, the Excel and the checks.
// Covering test: test/cadre-duty-roster.test.ts.
import type { ISODate } from '../lib/dates';
import type { Cadre, CadreDuty, CadreService } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import { KIND_NAME } from '../model/duty';
import type { AppState } from '../model/state';
import { cadreOnlyOf } from '../duty/cadreOnly';
import { dutyStats, type DutyStat } from '../duty/dutyStats';
import { isHol } from '../duty/holidays';
import { postBy } from '../duty/posts';
import { carryOf } from './dutyAvail';
import { catOf, dutyCfgOf, personOf } from './dutyCfg';
import { daysOfMonth, monthOf, shiftMonth } from './plan';

/**
 * The duties of one member on one day: the schedule, and the posts of the soldiers (`seat`). `seat.svc` is the service of the
 * cadre schedule that a «Μόνο στελέχη» post counts as (@decision Michael 24/11: it counts and shows as its service, e.g.
 * ΑΥΔΜ, not as «Σ»).
 */
export interface DayDuty {
  roster: CadreDuty[];
  seat: { k: string; label: string; svc?: CadreService }[];
}
type DutyIdx = Map<string, Map<ISODate, DayDuty>>;
const idxCache = new WeakMap<Map<number, DutyStat>, { duties?: CadreDuty[]; cl: Cadre[]; set: Settings; idx: DutyIdx }>();
const NO_DUTIES: CadreDuty[] = [];
/** The service that a post «Μόνο στελέχη» counts as («Μετρά ως υπηρεσία», else the first of the group); nothing for other posts. */
function seatService(st: Settings): (k: string) => CadreService | undefined {
  const co = cadreOnlyOf(st);
  if (!co.size) return () => undefined;
  const cfg = dutyCfgOf(st);
  return (k) => {
    const o = k && co.get(k);
    if (!o) return undefined;
    const g = cfg.groups.find((x) => x.id === o.group);
    return g?.services.find((x) => x.id === o.as) || g?.services[0];
  };
}
/** Index cid → day → duties. Rebuilt only when the duty log, the schedule or the list changes. */
export function dutyIndex(s: AppState): DutyIdx {
  const st = dutyStats(s);
  const hit = idxCache.get(st);
  if (hit && hit.duties === s.cadreDuties && hit.cl === s.cadreList && hit.set === s.settings) return hit.idx;
  const idx: DutyIdx = new Map();
  const day = (cid: string, d: ISODate): DayDuty => {
    let m = idx.get(cid);
    if (!m) {
      m = new Map();
      idx.set(cid, m);
    }
    let x = m.get(d);
    if (!x) {
      x = { roster: [], seat: [] };
      m.set(d, x);
    }
    return x;
  };
  const svcOf = seatService(s.settings);
  for (const c of s.cadreList || []) {
    if (c.pid == null) continue;
    for (const e of st.get(c.pid)?.log || []) {
      const svc = svcOf(e.k);
      day(c.id, e.d).seat.push({
        k: e.k,
        label: (e.k && postBy(s, e.k)?.label) || (KIND_NAME as Record<string, string>)[e.kind] || e.kind,
        ...(svc ? { svc } : {}),
      });
    }
  }
  for (const x of s.cadreDuties || NO_DUTIES) day(x.cid, x.date).roster.push(x);
  idxCache.set(st, { duties: s.cadreDuties, cl: s.cadreList, set: s.settings, idx });
  return idx;
}
/** The duties of a member on a day (undefined = none). */
export const dayOf = (s: AppState, cid: string, d: ISODate): DayDuty | undefined => dutyIndex(s).get(cid)?.get(d);

/** What a member did in a month: all, from the schedule, from the posts of the soldiers, on weekends and holidays. */
export interface MonthCount {
  done: number;
  roster: number;
  seat: number;
  hol: number;
}
/** The count of a month. `exclude`: the id of a duty of the schedule to leave out (while it is changed). */
export function monthCount(s: AppState, cid: string, ym: string, exclude?: string): MonthCount {
  const m = dutyIndex(s).get(cid);
  const out: MonthCount = { done: 0, roster: 0, seat: 0, hol: 0 };
  if (!m) return out;
  const N = daysOfMonth(ym);
  for (let i = 1; i <= N; i++) {
    const d = ym + '-' + String(i).padStart(2, '0');
    const x = m.get(d);
    if (!x) continue;
    const r = exclude ? x.roster.filter((y) => y.id !== exclude).length : x.roster.length;
    const n = r + x.seat.length;
    if (!n) continue;
    out.roster += r;
    out.seat += x.seat.length;
    out.done += n;
    if (isHol(s.settings, d)) out.hol += n;
  }
  return out;
}
const plannedIdx = new WeakMap<CadreDuty[], Set<string>>();
/** Months with a duty in the schedule: only from these a balance is carried (else the first month would get +limit). */
export function plannedMonths(s: Pick<AppState, 'cadreDuties'>): Set<string> {
  const all = s.cadreDuties || NO_DUTIES;
  let m = plannedIdx.get(all);
  if (!m) {
    m = new Set(all.map((x) => monthOf(x.date)));
    plannedIdx.set(all, m);
  }
  return m;
}
/** The limit of a month: the count, the base and the extra, the carry from the month before and to the next. */
export interface MonthLimit extends MonthCount {
  cat: 'off' | 'nco';
  base: number;
  effBase: number;
  extra: number;
  carry: number;
  nextCarry: number;
}
const baseOf = (s: AppState, c: Cadre): { base: number; extra: number } => {
  const cfg = dutyCfgOf(s.settings);
  const p = personOf(s, c.id);
  const l = cfg.limits[catOf(s, c)];
  return p.limit != null
    ? { base: p.limit, extra: l.extra }
    : c.monthMax
      ? { base: c.monthMax, extra: 0 }
      : { base: l.base, extra: l.extra };
};
// Takes part in the schedule of the month: has a group, or a duty that month, and is not «light duties, none».
const inPlan = (s: AppState, c: Cadre, ym: string, roster: number): boolean => {
  const p = personOf(s, c.id);
  return (!!p.group || roster > 0) && !(p.none && (!p.none.until || p.none.until >= ym + '-01'));
};
/** The limit of a member for the month `ym`. */
export function monthLimit(s: AppState, c: Cadre, ym: string, exclude?: string): MonthLimit {
  const cfg = dutyCfgOf(s.settings);
  const cnt = monthCount(s, c.id, ym, exclude);
  const { base, extra } = baseOf(s, c);
  const planned = plannedMonths(s);
  let carry = 0;
  if (cfg.carry) {
    const pm = shiftMonth(ym, -1);
    if (planned.has(pm)) {
      const prev = monthCount(s, c.id, pm);
      if (inPlan(s, c, pm, prev.roster)) carry = carryOf(s, c, pm, base, prev.done);
    }
  }
  const nextCarry = cfg.carry && planned.has(ym) && inPlan(s, c, ym, cnt.roster) ? carryOf(s, c, ym, base, cnt.done) : 0;
  return { ...cnt, cat: catOf(s, c), base, effBase: Math.max(0, base + carry), extra, carry, nextCarry };
}
