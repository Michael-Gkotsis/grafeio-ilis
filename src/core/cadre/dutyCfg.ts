// Duties of the cadre (Michael, 17/11, a sergeant's proposal): the settings and the per-member options.
//
// Purpose: `dutyCfgOf` (the settings with defaults, cached), `serviceOf` (a service by id with its group), the options of
//   one member (`personOf`, `cleanPerson`, `restrictedIn`) and the small helpers of the schedule (`runsOn`, `catOf`).
// Does NOT: count duties or check who may do what (dutyCount.ts, dutyEligible.ts) and never blocks anything.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: the groups and services are data the user writes (ΑΥΔΜ, Πύλη, Φυλάκιο…), so everything has a default and the
//   screen and the Excel read the same cleaned values.
// Covering test: test/cadre-duty-roster.test.ts.
import { readNeed } from '../duty/needData';
import { weekday, type ISODate } from '../lib/dates';
import type { Cadre, CadreDutyCfg, CadreDutyGroup, CadreDutyPerson, CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';
import { sideOfListed } from '../people/rankSide';
import { daysOfMonth } from './plan';
import { groupsOf } from './groupsOf';
import { readMemberMeasures } from './measureRead';

export { groupsOf, inGroup, withGroups } from './groupsOf';

/** Defaults: no group, 3 (+1) duties a month for officers, 4 (+1) for the others, 1 day of rest, carry and holiday fairness on. */
export const DEFAULT_DUTY: CadreDutyCfg = {
  groups: [],
  limits: { off: { base: 3, extra: 1 }, nco: { base: 4, extra: 1 } },
  rest: 1,
  carry: true,
  fairHol: true,
};
const cfgIdx = new WeakMap<object, CadreDutyCfg>();
const nn = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);
const cleanDays = (v: unknown): number[] | undefined => {
  const a = Array.isArray(v)
    ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x <= 6))].sort()
    : [];
  return a.length ? a : undefined;
};
/** The own monthly limit of a service (PR 2.18): a whole number from 0 up, else undefined (no own limit). */
export const svcLimitOf = (v: Pick<CadreService, 'limit'> | undefined): number | undefined =>
  typeof v?.limit === 'number' && Number.isFinite(v.limit) && v.limit >= 0 ? Math.floor(v.limit) : undefined;
const serviceClean = (v: CadreService): CadreService => {
  const days = cleanDays(v.days);
  const limit = svcLimitOf(v);
  const need = readNeed(v.need);
  return {
    id: String(v.id),
    name: String(v.name || v.id),
    short: String(v.short || v.name || v.id),
    perDay: Math.max(1, Math.floor(nn(v.perDay, 1))),
    h24: v.h24 !== false,
    hkCol: String(v.hkCol || ''),
    ...(v.offOnly ? { offOnly: true } : {}),
    ...(days ? { days } : {}),
    ...(limit != null ? { limit } : {}),
    ...(need ? { need } : {}),
  };
};
/** The settings of the duties of the cadre with every missing or wrong value replaced by the default. Cached per object. */
export function dutyCfgOf(st: Pick<Settings, 'cadreDuty'>): CadreDutyCfg {
  const raw = st.cadreDuty;
  if (!raw) return DEFAULT_DUTY;
  const hit = cfgIdx.get(raw);
  if (hit) return hit;
  const lim = (k: 'off' | 'nco') => ({
    base: nn(raw.limits?.[k]?.base, DEFAULT_DUTY.limits[k].base),
    extra: nn(raw.limits?.[k]?.extra, DEFAULT_DUTY.limits[k].extra),
  });
  const groups: CadreDutyGroup[] = Array.isArray(raw.groups)
    ? raw.groups
        .filter((g) => g?.id)
        .map((g) => ({
          id: String(g.id),
          name: String(g.name || g.id),
          services: (Array.isArray(g.services) ? g.services : []).filter((v) => v?.id).map(serviceClean),
        }))
    : [];
  const c: CadreDutyCfg = {
    groups,
    limits: { off: lim('off'), nco: lim('nco') },
    rest: Math.floor(nn(raw.rest, 1)),
    carry: raw.carry !== false,
    fairHol: raw.fairHol !== false,
  };
  cfgIdx.set(raw, c);
  return c;
}
/** A service with its group. */
export interface ServiceHit {
  svc: CadreService;
  group: CadreDutyGroup;
}
const svcIdx = new WeakMap<CadreDutyCfg, Map<string, ServiceHit>>();
/** The service with this id (the first, if two groups use the same id) and its group. */
export function serviceOf(cfg: CadreDutyCfg, id: string): ServiceHit | undefined {
  let m = svcIdx.get(cfg);
  if (!m) {
    m = new Map();
    for (const g of cfg.groups) for (const v of g.services) if (!m.has(v.id)) m.set(v.id, { svc: v, group: g });
    svcIdx.set(cfg, m);
  }
  return m.get(id);
}
/** A free id: `p` + the first number not in `used`. */
export const newDutyId = (used: string[], p: string): string => {
  let i = used.length + 1;
  while (used.includes(p + i)) i++;
  return p + i;
};
/** Does the service run on this day (no weekday list = every day)? */
export const runsOn = (v: CadreService, d: ISODate): boolean => !v.days?.length || v.days.includes(weekday(d));

const NO_PERSON: CadreDutyPerson = {};
/** The options of one member (group, limit, restrictions); empty when none. */
export const personOf = (s: Pick<AppState, 'cadreDutyOf'>, cid: string): CadreDutyPerson =>
  s.cadreDutyOf?.[cid] || NO_PERSON;
/** Is the member an officer (the officer rows of the «ΗΚΑΙ», or «Μετρά ως» of his rank)? */
export const isOff = (s: Pick<AppState, 'settings'>, c: Cadre): boolean => sideOfListed(s.settings.lists, c) === 'off';
/** The category of the member for the monthly limit. */
export const catOf = (s: Pick<AppState, 'settings'>, c: Cadre): 'off' | 'nco' => (isOff(s, c) ? 'off' : 'nco');
/** Does a setting with «until» still hold on day `d`? */
export const live = (u: { until?: ISODate }, d: ISODate): boolean => !u.until || d <= u.until;
/** The options of a member without empty parts; null when nothing is left. */
export function cleanPerson(p: CadreDutyPerson): CadreDutyPerson | null {
  const o: CadreDutyPerson = {};
  const gs = groupsOf(p);
  if (gs.length) o.group = gs[0];
  if (gs.length > 1) o.more = gs.slice(1);
  if (typeof p.limit === 'number' && Number.isFinite(p.limit) && p.limit >= 0) o.limit = Math.floor(p.limit);
  if (p.none) o.none = p.none.until ? { until: p.none.until } : {};
  if (p.only?.services?.length)
    o.only = { services: [...p.only.services], ...(p.only.until ? { until: p.only.until } : {}) };
  if (p.no24)
    o.no24 = {
      ...(p.no24.until ? { until: p.no24.until } : {}),
      ...(p.no24.why?.trim() ? { why: p.no24.why.trim() } : {}),
    };
  const dw = cleanDays(p.noDow);
  if (dw) o.noDow = dw;
  const ms = readMemberMeasures(p.measures); // PA.4: the own measures of the unit stay when the card is saved
  if (ms.length) o.measures = [...ms];
  const sk = [...new Set((p.skip || []).filter((x): x is string => typeof x === 'string' && x !== ''))]; // PA.5
  if (sk.length) o.skip = sk;
  return Object.keys(o).length ? o : null;
}
/** Is there a restriction that holds on some day of the month `ym`? */
export function restrictedIn(p: CadreDutyPerson, ym: string): boolean {
  const lo = ym + '-01';
  const hi = ym + '-' + String(daysOfMonth(ym)).padStart(2, '0');
  const none = !!p.none && live(p.none, hi) && (!p.none.until || p.none.until >= lo);
  const only = !!p.only && (!p.only.until || p.only.until >= lo);
  const no24 = !!p.no24 && (!p.no24.until || p.no24.until >= lo);
  return none || only || no24;
}
