// Every duty of every soldier or cadre member, ready for the totals of a period.
//
// Purpose: `soldierTally` and `cadreTally` (the people with their days and the service columns).
// Does NOT: choose a period or add up (dutyTally.ts).
// Owner layer: core/cadre (pure).
// Why: the numbers must equal what the app says today. Soldiers follow `rangeStats` (core/duty/dutyStats.ts): a
//   «Μετρά για 1» day counts 1, every duty on a holiday counts in the holidays, and a service column counts every duty.
//   Cadre follow `monthCount` (dutyCount.ts).
// Covering test: test/duty-totals.test.ts.
import type { ISODate } from '../lib/dates';
import { checkKinds, kindLabel } from '../duty/checkKinds';
import { countOf, onceKeyOfCadre } from '../duty/dutyOnce';
import { dutyCheckCells } from '../duty/dutyCheckCells';
import { isHol } from '../duty/holidays';
import { baseTotal, dutyStats, type DutyStat } from '../duty/dutyStats';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { dutyIndex, type DayDuty } from './dutyCount';
import { dutyCfgOf, serviceOf } from './dutyCfg';
import { screenCadre } from './rankOrder';
import type { TallyCol, TallyDay, TallyPerson } from './dutyTally';

/** The column of a «Μόνο στελέχη» post that counts as no service. */
const SEAT_COL = '_seat';
/** The column of a duty of a service that no longer exists. */
const LOST_COL = '_lost';

/** The people and the service columns. */
export interface Tally {
  people: TallyPerson[];
  cols: TallyCol[];
}

const byDate = <T>(a: [string, T], b: [string, T]) => a[0].localeCompare(b[0]);

/** The days of one cadre member. */
function cadreDays(
  s: AppState,
  cid: string,
  days: Map<ISODate, DayDuty> | undefined,
  codeOf: (id: string) => string,
  colOf: (id: string) => string,
): TallyDay[] {
  return [...(days || [])].sort(byDate).flatMap(([d, x]) => {
    const ids = [...x.roster.map((y) => y.svc), ...x.seat.map((y) => y.svc?.id ?? SEAT_COL)];
    if (!ids.length) return [];
    const off = isHol(s.settings, d);
    const n = countOf(s.dutyOnce, d, onceKeyOfCadre(cid), ids.length);
    return [{ d, ids: ids.map((id) => [colOf(id)]), codes: ids.map(codeOf), n, hol: off ? n : 0, off }];
  });
}

/** The cadre, in the order of the screens, with the services that have a duty as columns. */
export function cadreTally(s: AppState): Tally {
  const cfg = dutyCfgOf(s.settings);
  const idx = dutyIndex(s);
  const used = new Set<string>();
  const codeOf = (id: string) => (id === SEAT_COL ? 'Σ' : serviceOf(cfg, id)?.svc.short || '?');
  const colOf = (id: string) => {
    const col = id === SEAT_COL || serviceOf(cfg, id) ? id : LOST_COL;
    used.add(col);
    return col;
  };
  const people = screenCadre(s.cadreList || [], s.settings.lists).flatMap((c): TallyPerson[] => {
    const days = cadreDays(s, c.id, idx.get(c.id), codeOf, colOf);
    if (!c.active && !days.length) return [];
    const name = c.last + ' ' + c.first;
    return [
      { key: c.id, rank: rankTxt(c), name, ...(c.sub && { sub: c.sub }), active: !!c.active, days, hand: [], before: false },
    ];
  });
  const cols: TallyCol[] = [];
  for (const g of cfg.groups)
    for (const v of g.services)
      if (used.has(v.id) && !cols.some((y) => y.id === v.id)) cols.push({ id: v.id, short: v.short, name: v.name });
  if (used.has(SEAT_COL)) cols.push({ id: SEAT_COL, short: 'Σ', name: 'Θέσεις στρατιωτών' });
  if (used.has(LOST_COL)) cols.push({ id: LOST_COL, short: 'Άλλη', name: 'Άλλη' });
  return { people, cols };
}

/**
 * The columns of the soldiers: those of the check list, plus any duty that has none there (another set of services), so
 * the columns add up. Services with one name share a column.
 */
function soldierCols(s: AppState, st: Map<number, DutyStat>) {
  const cols: TallyCol[] = [];
  const colByKey = new Map<string, string>();
  const add = (k: string) => {
    if (colByKey.has(k)) return;
    const name = kindLabel(s, k);
    let col = cols.find((c) => c.name === name);
    if (!col) {
      col = { id: k, short: name, name };
      cols.push(col);
    }
    colByKey.set(k, col.id);
  };
  for (const k of checkKinds(s, st)) add(k);
  for (const x of st.values())
    for (const e of x.log) if (![e.kind, e.t].some((k) => k && colByKey.has(k))) add(e.t || e.kind);
  const colsOf = (keys: (string | undefined)[]) => [
    ...new Set(keys.flatMap((k) => (k && colByKey.has(k) ? [colByKey.get(k)!] : []))),
  ];
  return { cols, colByKey, colsOf };
}

/** The days of one soldier from the log of his stats. */
function soldierLog(
  x: DutyStat,
  codes: (d: ISODate) => string[],
  colsOf: (keys: (string | undefined)[]) => string[],
): TallyDay[] {
  const days = new Map<ISODate, TallyDay>();
  for (const e of x.log) {
    let day = days.get(e.d);
    if (!day) {
      day = { d: e.d, ids: [], codes: codes(e.d), n: 0, hol: 0, off: e.h };
      days.set(e.d, day);
    }
    day.ids.push(colsOf([e.kind, e.t]));
    day.n = x.once?.includes(e.d) ? 1 : day.ids.length;
    if (e.h) day.hol += 1;
  }
  return [...days.values()].sort((a, b) => a.d.localeCompare(b.d));
}

/** The soldiers, in the order of the Δυναμολόγιο, with the columns of the check. */
export function soldierTally(s: AppState): Tally {
  const st = dutyStats(s);
  const { per } = dutyCheckCells(s, [...new Set([...st.values()].flatMap((x) => x.log.map((e) => e.d)))].sort());
  const { cols, colByKey, colsOf } = soldierCols(s, st);
  const people = s.people.flatMap((p): TallyPerson[] => {
    const x = st.get(p.id);
    if (!p.active && !x?.log.length && !x?.handM) return [];
    const hand = Object.entries(x?.handM || {}).map(([ym, h]) => {
      const cells: Record<string, number> = {};
      for (const [k, n] of Object.entries(h.byKind)) {
        const col = colByKey.get(k);
        if (col) cells[col] = (cells[col] || 0) + n;
      }
      return { ym, total: h.total, hol: h.hol, cells };
    });
    const base = s.baseline?.[p.id];
    const days = x ? soldierLog(x, (d) => (per.get(p.id)?.get(d) || []).map((c) => c.code), colsOf) : [];
    const before = !!base && (baseTotal(base) > 0 || !!base.hol);
    return [
      { key: String(p.id), rank: rankTxt(p), name: p.last + ' ' + p.first, ...(p.sub && { sub: p.sub }), active: p.active, days, hand, before },
    ];
  });
  return { people, cols };
}
