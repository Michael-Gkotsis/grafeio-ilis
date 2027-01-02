// Cadre leave and exemptions (Michael, 17/11, a sergeant's proposal): how many days of leave each cadre member has
// left in the year, and the exemption card.
//
// Purpose: the yearly quotas per leave kind (Κανονική 30, Άδεια μικρής διάρκειας 10, and the user's own: Γονική…),
//   `quotaBalances` (with last year's days first: leaveCarry.ts), `leaveOverdraft` (a warning, never a block), the card of exemptions (`apalLedger`, `apalCard`:
//   each duty gives one, each «Απαλλαγή» status takes one), the summary for the list and the Excel sheets
//   (`leaveSheets`).
// Does NOT: block anything (the screens warn), write the Excel file (main does; capitals are put there) or touch the
//   duty and fairness calculation of the soldiers.
// Owner layer: core/cadre (pure: no fs, no Electron, no React); imports core/duty, core/people and core/model.
// Why: the screen, the list and the Excel must give the same numbers, so the rules live in one place.
// Covering test: test/cadre-balance.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import { cadreAbsOf } from '../people/kinds';
import { KIND_NAME } from '../model/duty';
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';
import type { Cadre, CadreAbs, CadreGrant, CadreLeaveCfg, LeaveQuota } from '../model/cadreRecord';
import { dutyStats } from '../duty/dutyStats';
import { isHol } from '../duty/holidays';
import { postBy } from '../duty/posts';
import { daysInYear, keepOutside } from './leaveDays';
import { cadreHome } from './officeOf';
import { isLeave, usesQuota } from './quotaUse';
import { carryLimit, carrySource, prevDays, sumDays, yearCarry, type CarrySource, type PrevDays } from './leaveCarry';

export { daysInYear, usesQuota };
// Οι προεπιλογές (ό,τι λείπει από τις Ρυθμίσεις): 30 + 10 μέρες τη χρονιά για όλους, ημερολογιακές μέρες, μία απαλλαγή ανά υπηρεσία
export const DEFAULT_QUOTAS: LeaveQuota[] = [
  { id: 'ka', name: 'Κανονική άδεια', perYear: 30, kinds: ['ka'], all: true },
  { id: 'amd', name: 'Άδεια μικρής διάρκειας', perYear: 10, kinds: ['amd'], all: true },
];
export const DEFAULT_LEAVE: CadreLeaveCfg = {
  quotas: DEFAULT_QUOTAS,
  count: 'calendar',
  apalPerDuty: 1,
  apalHolExtra: 0,
  apalExpire: 'never',
};
export const APAL = 'apal'; // το «είδος» των αρχικών απαλλαγών στα CadreGrant.quota
const cfgIdx = new WeakMap<object, CadreLeaveCfg>();
export function leaveCfgOf(st: Pick<Settings, 'cadreLeave'>): CadreLeaveCfg {
  const raw = st.cadreLeave;
  if (!raw) return DEFAULT_LEAVE;
  let c = cfgIdx.get(raw);
  if (c) return c;
  const n = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d);
  c = {
    quotas: Array.isArray(raw.quotas)
      ? raw.quotas
          .filter((q) => q && q.id)
          .map((q) => ({
            id: String(q.id),
            name: String(q.name || q.id),
            perYear: n(q.perYear, 0),
            kinds: Array.isArray(q.kinds) ? q.kinds : [],
            all: q.all !== false,
          }))
      : DEFAULT_QUOTAS,
    count: raw.count === 'working' ? 'working' : 'calendar',
    apalPerDuty: n(raw.apalPerDuty, 1),
    apalHolExtra: n(raw.apalHolExtra, 0),
    apalExpire: raw.apalExpire === 'year' ? 'year' : 'never',
    ...(raw.apalDue === false ? { apalDue: false as const } : {}),
  };
  cfgIdx.set(raw, c);
  return c;
}
/** A number of days as shown: at most two decimals, a comma as the separator (7.5 → «7,5»). */
export const daysTxt = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');
export const newQuotaId = (quotas: LeaveQuota[]): string => {
  let i = quotas.length + 1;
  while (quotas.some((q) => q.id === 'q' + i)) i++;
  return 'q' + i;
};

// ---- ευρετήρια (ανά πίνακα, ξαναχτίζονται μόνο όταν αλλάξει ο πίνακας) ----
const absIdx = new WeakMap<CadreAbs[], Map<string, CadreAbs[]>>();
const NONE: CadreAbs[] = [];
export function absOf(s: Pick<AppState, 'cadreAbs'>, cid: string): CadreAbs[] {
  const all = s.cadreAbs || NONE;
  let m = absIdx.get(all);
  if (!m) {
    m = new Map();
    for (const a of all) {
      const l = m.get(a.cid);
      if (l) l.push(a);
      else m.set(a.cid, [a]);
    }
    absIdx.set(all, m);
  }
  return m.get(cid) || NONE;
}
const grantIdx = new WeakMap<CadreGrant[], Map<string, CadreGrant[]>>();
const NO_GRANTS: CadreGrant[] = [];
function grantsOf(s: Pick<AppState, 'cadreGrants'>, cid: string): CadreGrant[] {
  const all = s.cadreGrants || NO_GRANTS;
  let m = grantIdx.get(all);
  if (!m) {
    m = new Map();
    for (const g of all) {
      const l = m.get(g.cid);
      if (l) l.push(g);
      else m.set(g.cid, [g]);
    }
    grantIdx.set(all, m);
  }
  return m.get(cid) || NO_GRANTS;
}

// ---- άδειες ----
export interface QuotaBal {
  quota: LeaveQuota;
  base: number;
  extra: number;
  /** Days of last year counted in `entitled`: the ones he used, and with `today` also the ones he can still take. */
  carry: number;
  entitled: number;
  /** Days taken in the year, and `next`. */
  used: number;
  left: number;
  /** Days of this year used by the leaves of next January (counted in `used`); missing = none. */
  next?: number;
  /** Last year's days, only for the quota they are counted for by themselves. */
  prev?: PrevDays;
}
export type BalState = Pick<AppState, 'cadreAbs' | 'cadreGrants' | 'settings' | 'joined'>;

/** The leaves, the grants and the days of one member and one quota, as leaveCarry.ts asks for them. */
export function carrySourceOf(s: BalState, cid: string, q: LeaveQuota, abs: CadreAbs[]): CarrySource {
  const cfg = leaveCfgOf(s.settings);
  const lists = s.settings.lists;
  const uses = abs.filter((a) => usesQuota(q, a.kind, lists));
  const leaves = abs.filter((a) => isLeave(cfg.quotas, a.kind, lists));
  return carrySource(s.settings, q, cfg.count, { uses, leaves, grants: grantsOf(s, cid) });
}

/**
 * The leave kinds a member has in `year` (the ones for everyone, and the ones given to him) and the days left. The days of
 * January are paid first by what last year left (Κανονική only, up to `carryLimit`).
 * @param abs - his statuses, or supposed ones (a warning)
 * @param today - also counts the days of last year that he can still take today; missing = only the ones he used
 */
export function quotaBalances(
  s: BalState,
  cid: string,
  year: number,
  abs: CadreAbs[] = absOf(s, cid),
  today?: ISODate,
): QuotaBal[] {
  s = cadreHome(s, cid);
  const cfg = leaveCfgOf(s.settings);
  const gr = grantsOf(s, cid).filter((g) => g.year === year && g.quota !== APAL);
  return cfg.quotas.flatMap((q) => {
    const mine = gr.filter((g) => g.quota === q.id);
    if (!q.all && !mine.length) return [];
    const base = q.all ? q.perYear : 0;
    const extra = sumDays(mine, 'extra');
    const src = carrySourceOf(s, cid, q, abs);
    const c = q.kinds.includes('ka') ? yearCarry(src, year) : null;
    const limit = carryLimit(s.settings, q, year);
    const carry = !c || !limit ? sumDays(mine, 'carry') : today && today <= limit ? c.days : c.used;
    const used = src.total(year) + (c?.next || 0);
    const entitled = base + extra + carry;
    const bal: QuotaBal = { quota: q, base, extra, carry, entitled, used, left: entitled - used };
    if (c?.next) bal.next = c.next;
    if (c && limit) bal.prev = prevDays(s.settings, src, c, year);
    return [bal];
  });
}

/** A status as it is typed: `id` = the one being changed. */
export type LeaveCand = { id?: string; kind: string; from: ISODate; to: ISODate; free?: number };

/** His statuses once `cand` is written: the old ones lose the days that fall on it. */
export const withCand = (s: BalState, cid: string, cand: LeaveCand): CadreAbs[] => [
  ...keepOutside(s.settings, absOf(s, cid), cand),
  { id: '', cid, kind: cand.kind, from: cand.from, to: cand.to, free: cand.free },
];

/**
 * The warning of a status that is being written or changed: which kinds go below 0 (it never blocks). A year after the
 * leave counts only when the leave makes it worse: its January had used days that the leave now takes.
 */
export function leaveOverdraft(s: BalState, cid: string, cand: LeaveCand): { name: string; year: number; left: number }[] {
  if (cand.to < cand.from) return [];
  const abs = withCand(s, cid, cand);
  const last = +cand.to.slice(0, 4);
  const years = Array.from({ length: last - +cand.from.slice(0, 4) + 2 }, (_, i) => +cand.from.slice(0, 4) + i);
  return years.flatMap((year) =>
    quotaBalances(s, cid, year, abs)
      .filter((b) => b.left < 0 && usesQuota(b.quota, cand.kind, s.settings.lists))
      .filter((b) => year <= last || b.left < (quotaBalances(s, cid, year).find((x) => x.quota.id === b.quota.id)?.left ?? 0))
      .map((b) => ({ name: b.quota.name, year, left: b.left })),
  );
}

// ---- απαλλαγές ----
export interface ApalRow {
  d: ISODate;
  what: string;
  gain: number;
  take: number;
  left: number;
  kind: 'duty' | 'apal' | 'start' | 'reset';
  id?: string;
}
type ApalEv = { d: ISODate; ord: number; what: string; gain: number; take: number; kind: ApalRow['kind']; id?: string };
// Τα γεγονότα της καρτέλας: υπηρεσίες (κέρδος), μέρες «Απαλλαγή» (πήρε) και αρχικό υπόλοιπο, χωρίς ταξινόμηση ή υπόλοιπο
function apalEvents(s: AppState, c: Cadre, today?: ISODate): ApalEv[] {
  const cfg = leaveCfgOf(s.settings);
  const lists = s.settings.lists;
  const ev: ApalEv[] = [];
  if (c.pid != null && cfg.apalPerDuty + cfg.apalHolExtra > 0) {
    // a «μόνο στελέχη» post linked to a cadre duty is also a row of the schedule (via = the post): it counts once,
    // from the schedule
    const linked = new Set<string>();
    for (const x of s.cadreDuties || []) if (x.cid === c.id && x.via) linked.add(x.date + '|' + x.via);
    for (const e of dutyStats(s).get(c.pid)?.log || NONE_LOG) {
      if (today && e.d > today) continue;
      if (linked.size && linked.has(e.d + '|' + e.k)) continue;
      const g = cfg.apalPerDuty + (e.h ? cfg.apalHolExtra : 0);
      if (g <= 0) continue;
      const post = e.k ? postBy(s, e.k) : undefined;
      ev.push({
        d: e.d,
        ord: 1,
        what:
          'Υπηρεσία ' +
          (post?.label || (KIND_NAME as Record<string, string>)[e.kind] || e.kind) +
          (e.h ? ' (ΣΚ/αργία)' : ''),
        gain: g,
        take: 0,
        kind: 'duty',
      });
    }
  }
  // duties of the cadre schedule (core/cadre/duty.ts) give exemptions like the duties on the posts, with the name of the duty
  if (cfg.apalPerDuty + cfg.apalHolExtra > 0 && s.cadreDuties?.length) {
    const names = new Map<string, string>(); // no import of duty.ts (import cycle)
    for (const g of s.settings.cadreDuty?.groups || []) for (const v of g.services || []) names.set(v.id, v.name);
    for (const x of s.cadreDuties) {
      if (x.cid !== c.id || (today && x.date > today)) continue;
      const h = isHol(s.settings, x.date);
      const g = cfg.apalPerDuty + (h ? cfg.apalHolExtra : 0);
      if (g <= 0) continue;
      ev.push({
        d: x.date,
        ord: 1,
        what: 'Υπηρεσία ' + (names.get(x.svc) || x.svc) + (h ? ' (ΣΚ/αργία)' : ''),
        gain: g,
        take: 0,
        kind: 'duty',
      });
    }
  }
  for (const a of absOf(s, c.id)) {
    const k = cadreAbsOf(a.kind, lists);
    if (a.kind !== APAL && k?.[0] !== APAL) continue;
    for (let d = a.from, n = 0; d <= a.to && n < 400; d = addDays(d, 1), n++)
      ev.push({
        d,
        ord: 2,
        what: 'Απαλλαγή (κατάσταση στα Στελέχη)' + (a.note ? ' · ' + a.note : ''),
        gain: 0,
        take: 1,
        kind: 'apal',
        id: a.id,
      });
  }
  for (const g of grantsOf(s, c.id))
    if (g.quota === APAL)
      ev.push({
        d: g.year + '-01-01',
        ord: 0,
        what: 'Αρχικό υπόλοιπο' + (g.note ? ' · ' + g.note : ''),
        gain: Math.max(0, g.days),
        take: Math.max(0, -g.days),
        kind: 'start',
        id: g.id,
      });
  return ev;
}
// Όλη η καρτέλα του στελέχους με ημερομηνίες: +apalPerDuty (και apalHolExtra σε ΣΚ/αργία) για κάθε υπηρεσία του, −1 για κάθε μέρα με
// κατάσταση «Απαλλαγή», και το αρχικό υπόλοιπο. today: οι υπηρεσίες που δεν έγιναν ακόμα δεν δίνουν απαλλαγή (οι απαλλαγές που πήρε μετρούν πάντα)
export function apalLedger(s: AppState, c: Cadre, today?: ISODate): ApalRow[] {
  s = cadreHome(s, c.id);
  const cfg = leaveCfgOf(s.settings);
  const ev = apalEvents(s, c, today);
  ev.sort((a, b) => a.d.localeCompare(b.d) || a.ord - b.ord);
  const rows: ApalRow[] = [];
  let bal = 0;
  let year = ev.length ? +ev[0].d.slice(0, 4) : 0;
  for (const e of ev) {
    const y = +e.d.slice(0, 4);
    // με λήξη στο τέλος της χρονιάς: ό,τι δεν πήρε σβήνεται την 1/1 κάθε χρονιάς
    if (cfg.apalExpire === 'year' && y > year) {
      // a debt ends too: the row tells `apalDue` that nothing is owed by the new year (the card of a year hides it)
      if (bal !== 0) {
        const what = bal > 0 ? 'Λήγουν οι απαλλαγές του ' : 'Σβήνεται το χρέος του ';
        const [gain, take] = [Math.max(0, -bal), Math.max(0, bal)];
        rows.push({ d: y + '-01-01', what: what + year, gain, take, left: 0, kind: 'reset' });
      }
      bal = 0;
    }
    year = y;
    bal += e.gain - e.take;
    rows.push({
      d: e.d,
      what: e.what,
      gain: e.gain,
      take: e.take,
      left: bal,
      kind: e.kind,
      ...(e.id ? { id: e.id } : {}),
    });
  }
  return rows;
}
const NONE_LOG: { d: ISODate; k: string; h: boolean; kind: string }[] = [];
export interface ApalCard {
  opening: number;
  rows: ApalRow[];
  left: number;
  earned: number;
  taken: number;
}
// η καρτέλα μιας χρονιάς: υπόλοιπο στην αρχή της, οι γραμμές της και το υπόλοιπο στο τέλος της. Με λήξη στο τέλος της χρονιάς (expire 'year')
// ξεκινά από 0 και δεν δείχνει τη γραμμή λήξης της προηγούμενης· χρονιά χωρίς γραμμές μένει στο 0
export function apalCard(rows: ApalRow[], year: number, expire: CadreLeaveCfg['apalExpire'] = 'never'): ApalCard {
  const y = String(year);
  let opening = 0;
  const mine: ApalRow[] = [];
  let left = 0;
  for (const r of rows) {
    const ry = r.d.slice(0, 4);
    if (ry < y) {
      if (expire === 'never') {
        opening = r.left;
        left = r.left;
      }
    } else if (ry === y && !(expire === 'year' && r.kind === 'reset')) {
      mine.push(r);
      left = r.left;
    }
  }
  return {
    opening,
    rows: mine,
    left,
    earned: mine.reduce((a, r) => a + r.gain, 0),
    taken: mine.reduce((a, r) => a + r.take, 0),
  };
}
export const apalLeft = (s: AppState, c: Cadre, year: number, today?: ISODate): number =>
  apalCard(apalLedger(s, c, today), year, leaveCfgOf(cadreHome(s, c.id).settings).apalExpire).left;

// ---- σύνοψη για τη λίστα και το Excel ----
export interface CadreSummary {
  cid: string;
  quotas: QuotaBal[];
  leaveLeft: number;
  leaveEntitled: number;
  apal: number;
}
export function cadreSummary(s: AppState, c: Cadre, year: number, today?: ISODate): CadreSummary {
  const quotas = quotaBalances(s, c.id, year, undefined, today);
  return {
    cid: c.id,
    quotas,
    leaveLeft: quotas.reduce((a, b) => a + b.left, 0),
    leaveEntitled: quotas.reduce((a, b) => a + b.entitled, 0),
    apal: apalLeft(s, c, year, today),
  };
}
export function summaries(s: AppState, year: number, today?: ISODate): Map<string, CadreSummary> {
  return new Map((s.cadreList || []).map((c) => [c.id, cadreSummary(s, c, year, today)]));
}
/**
 * The leave kinds with a column in the «Στελέχη» list: as the Excel sheets (for everyone, or an active member has it).
 * @param sums - `summaries(...)` of the same year
 * @see test/cadre-leave-cols.test.ts
 */
export function leaveCols(s: AppState, sums: Map<string, CadreSummary>): LeaveQuota[] {
  const act = (s.cadreList || []).filter((c) => c.active);
  // a total has the quotas of every office, one column for each id
  const offices = s.joined && act.length ? [...new Set(act.map((c) => cadreHome(s, c.id)))] : [s];
  const shown = offices
    .flatMap((o) => leaveCfgOf(o.settings).quotas)
    .filter((q) => q.all || act.some((c) => sums.get(c.id)?.quotas.some((b) => b.quota.id === q.id)));
  return shown.filter((q, i) => shown.findIndex((x) => x.id === q.id) === i);
}
