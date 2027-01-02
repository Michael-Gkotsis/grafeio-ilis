// Duties of the cadre: the grid of a month, its rows and the check of the month.
//
// Purpose: `personCells` and `cellCode` (a cell of the grid), `dutySections` (the rows: groups, members without a group,
//   restrictions), `limitText`, `carryText`, `duByDay`, and `monthCheck` (empty services, over the limit, double duties).
// Does NOT: change anything or block anything; the numbers come from dutyCount.ts and the reasons from dutyEligible.ts.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: the screen and the Excel «ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ» show the same grid.
// Covering test: test/cadre-duty-roster.test.ts.
import { cadreFrom } from '../people/strengthDay';
import { MONTHS, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { Cadre, CadreDuty, CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { orderedCadre } from './cadre';
import { dutyIndex, monthCount, monthLimit, type MonthLimit } from './dutyCount';
import { cadreOnlyAll } from '../duty/cadreOnly';
import { RESTRICTION_CODES, eligibility, type Reason } from './dutyEligible';
import { dutyCfgOf, groupsOf, personOf, restrictedIn, runsOn, serviceOf } from './dutyCfg';
import { daysOfMonth, planDays, shiftMonth, type MonthIndex, type PlanCell } from './plan';

/** One cell of the grid: the duties of the schedule and of the soldiers' posts, the status and «Δεν θέλει υπηρεσία». */
export interface DutyCell {
  roster: { svc: CadreService | undefined; id: string; duty: CadreDuty }[];
  seat: { label: string; svc?: CadreService }[];
  state?: PlanCell;
  noDuty: boolean;
}
/** The cells of a member for every day of the month index. */
export function personCells(s: AppState, c: Cadre, index: MonthIndex): DutyCell[] {
  const cfg = dutyCfgOf(s.settings);
  const m = dutyIndex(s).get(c.id);
  const cs = index.cells.get(c.id);
  const nd = index.noDuty.get(c.id);
  return index.days.map((d, i) => {
    const x = m?.get(d.d);
    return {
      roster: (x?.roster || []).map((r) => ({ svc: serviceOf(cfg, r.svc)?.svc, id: r.svc, duty: r })),
      seat: (x?.seat || []).map((y) => ({ label: y.label, ...(y.svc ? { svc: y.svc } : {}) })),
      ...(cs?.[i] ? { state: cs[i] } : {}),
      noDuty: !!nd?.[i],
    };
  });
}
/** The codes of the soldiers' posts of a cell: a «Μόνο στελέχη» post is its service (ΑΥΔΜ), every other post one «Σ». */
const seatCodes = (x: DutyCell): string[] => {
  const l = x.seat.filter((y) => y.svc).map((y) => y.svc!.short);
  return x.seat.some((y) => !y.svc) ? [...l, 'Σ'] : l;
};
/** The code shown in a cell: the services («ΑΥΔΜ/Σ»), «Σ» for the soldiers' posts, else the status code. */
export const cellCode = (x: DutyCell): string =>
  x.roster.length || x.seat.length
    ? [...x.roster.map((r) => r.svc?.short || '?'), ...seatCodes(x)].join('/')
    : x.state?.code || '';

/** A block of rows of the grid. */
export interface DutySection {
  id: string;
  name: string;
  kind: 'group' | 'free' | 'restr';
  people: Cadre[];
}
/** The rows: one section per group, then the members without a group who did a duty, then the restrictions. */
export function dutySections(s: AppState, ym: string): DutySection[] {
  const cfg = dutyCfgOf(s.settings);
  const all = orderedCadre(s.cadreList || []).filter((c) => cadreFrom(c, ym));
  const mem = new Map<string, Cadre[]>();
  const free: Cadre[] = [];
  const restr: Cadre[] = [];
  const idx = dutyIndex(s);
  const N = daysOfMonth(ym);
  const hasRoster = (c: Cadre): boolean => {
    const m = idx.get(c.id);
    if (!m) return false;
    for (let i = 1; i <= N; i++) if (m.get(ym + '-' + String(i).padStart(2, '0'))?.roster.length) return true;
    return false;
  };
  for (const c of all) {
    const p = personOf(s, c.id);
    const gs = groupsOf(p).filter((id) => cfg.groups.some((x) => x.id === id));
    const r = restrictedIn(p, ym) && !hasRoster(c);
    if (r && (p.none || p.only || p.no24)) restr.push(c);
    else if (gs.length)
      for (const g of gs) {
        const l = mem.get(g);
        if (l) l.push(c);
        else mem.set(g, [c]);
      }
    else if (monthCount(s, c.id, ym).done) free.push(c);
  }
  const out: DutySection[] = cfg.groups.map((g) => ({
    id: g.id,
    name: g.name,
    kind: 'group' as const,
    people: mem.get(g.id) || [],
  }));
  if (free.length) out.push({ id: '_free', name: 'Χωρίς ομάδα (υπηρεσίες στρατιωτών)', kind: 'free', people: free });
  if (restr.length) out.push({ id: '_restr', name: 'Περιορισμοί', kind: 'restr', people: restr });
  return out;
}
/** The «Όριο» of a row: «3+1», or the restriction. */
export function limitText(s: AppState, c: Cadre, ym: string, lim: MonthLimit): string {
  const p = personOf(s, c.id);
  const cfg = dutyCfgOf(s.settings);
  if (p.none && restrictedIn({ none: p.none }, ym)) return 'καμία';
  if (p.only && restrictedIn({ only: p.only }, ym))
    return 'μόνο ' + p.only.services.map((id) => serviceOf(cfg, id)?.svc.short || id).join(', ');
  if (p.no24 && restrictedIn({ no24: p.no24 }, ym) && !lim.roster) return 'όχι 24ωρες';
  return lim.effBase + (lim.extra ? '+' + lim.extra : '');
}
/** The first three letters of a month name. */
export const monthShort = (ym: string): string => MONTHS[+ym.slice(5, 7) - 1].slice(0, 3);
/** «−1 Ιαν»: what moves to the next month. */
export const carryText = (ym: string, n: number): string =>
  n ? (n > 0 ? '+' : '−') + Math.abs(n) + ' ' + monthShort(shiftMonth(ym, 1)) : '—';

const NO_DUTIES: CadreDuty[] = [];
/** The duties of a month by «date|service id». */
export const duByDay = (s: Pick<AppState, 'cadreDuties'>, ym: string): Map<string, CadreDuty[]> => {
  const m = new Map<string, CadreDuty[]>();
  for (const x of s.cadreDuties || NO_DUTIES)
    if (x.date.startsWith(ym)) {
      const k = x.date + '|' + x.svc;
      const l = m.get(k);
      if (l) l.push(x);
      else m.set(k, [x]);
    }
  return m;
};
/** «rank last first» of a member ('?' when unknown). */
export const nameOf = (c: Cadre | undefined): string =>
  c ? [rankTxt(c), c.last, c.first].filter(Boolean).join(' ') : '?';
/** The first three letters of the surname, in capitals. */
export const threeOf = (c: Cadre | undefined): string => (c ? upper(c.last).slice(0, 3) : '?');

/** The check of a month. */
export interface MonthCheck {
  empty: { svc: CadreService; group: string; days: ISODate[]; missing: number }[];
  over: { c: Cadre; lim: MonthLimit }[];
  under: { c: Cadre; lim: MonthLimit }[];
  double: { c: Cadre; d: ISODate; what: string }[];
  broken: { c: Cadre; d: ISODate; svc: string; reasons: Reason[] }[];
}
function emptyServices(s: AppState, ym: string): MonthCheck['empty'] {
  const by = duByDay(s, ym);
  const days = planDays(s.settings, ym);
  const empty: MonthCheck['empty'] = [];
  for (const g of dutyCfgOf(s.settings).groups)
    for (const v of g.services) {
      const ds: ISODate[] = [];
      let missing = 0;
      for (const d of days)
        if (runsOn(v, d.d)) {
          const n = by.get(d.d + '|' + v.id)?.length || 0;
          if (n < v.perDay) {
            ds.push(d.d);
            missing += v.perDay - n;
          }
        }
      if (ds.length) empty.push({ svc: v, group: g.name, days: ds, missing });
    }
  return empty;
}
function brokenDuties(s: AppState, ym: string, people: Cadre[]): MonthCheck['broken'] {
  const cfg = dutyCfgOf(s.settings);
  const byId = new Map(people.map((c) => [c.id, c]));
  const broken: MonthCheck['broken'] = [];
  for (const x of s.cadreDuties || NO_DUTIES) {
    if (!x.date.startsWith(ym)) continue;
    const c = byId.get(x.cid) || (s.cadreList || []).find((y) => y.id === x.cid);
    if (!c) continue;
    const sv = serviceOf(cfg, x.svc);
    // an entry that came from a «Μόνο στελέχη» post with its own rule is judged by that rule (as the fill did)
    const need = x.via ? cadreOnlyAll(s.settings).get(x.via)?.need : undefined;
    const svc = sv && need ? { ...sv.svc, need } : sv?.svc;
    const reasons = eligibility(s, c, x.date, svc, { ignore: x.id }).filter((r) => RESTRICTION_CODES.includes(r.code));
    if (reasons.length) broken.push({ c, d: x.date, svc: sv?.svc.short || x.svc, reasons });
  }
  return broken.sort((a, b) => a.d.localeCompare(b.d));
}
/** Empty services, members over or under the limit, double duties and duties that break a restriction. */
export function monthCheck(s: AppState, ym: string): MonthCheck {
  const cfg = dutyCfgOf(s.settings);
  const days = planDays(s.settings, ym);
  const people = orderedCadre(s.cadreList || []).filter((c) => c.active);
  const over: MonthCheck['over'] = [];
  const under: MonthCheck['under'] = [];
  const double: MonthCheck['double'] = [];
  const idx = dutyIndex(s);
  for (const c of people) {
    const lim = monthLimit(s, c, ym);
    const p = personOf(s, c.id);
    if (lim.done > lim.effBase) over.push({ c, lim });
    else if (groupsOf(p).length && lim.done < lim.effBase && !restrictedIn({ none: p.none }, ym))
      under.push({ c, lim });
    const m = idx.get(c.id);
    if (m)
      for (const d of days) {
        const x = m.get(d.d);
        if (x && x.roster.length + x.seat.length > 1)
          double.push({
            c,
            d: d.d,
            what: [...x.roster.map((r) => serviceOf(cfg, r.svc)?.svc.short || r.svc), ...x.seat.map(() => 'Σ')].join(
              ' + ',
            ),
          });
      }
  }
  return { empty: emptyServices(s, ym), over, under, double, broken: brokenDuties(s, ym, people) };
}
