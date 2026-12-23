// Duty totals of a period, split by service, day, week or month (prototype; soldiers and cadre).
import { addDays, weekday, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { countOf, onceKeyOfCadre, onceKeyOfPid } from '../duty/dutyOnce';
import { dutyCheckCells } from '../duty/dutyCheckCells';
import { holName, isHol } from '../duty/holidays';
import type { DutyStat } from '../duty/dutyStats';
import { dutyIndex } from './dutyCount';
import { dutyCfgOf, serviceOf } from './dutyCfg';
import { screenCadre } from './rankOrder';

export const SEAT_COL = '_seat';
export type Split = 's' | 'd' | 'w' | 'm';
export interface TallyCol { id: string; short: string; name: string }
export interface TallyDay { d: ISODate; ids: string[]; codes: string[]; hol: string; n: number }
/** One person with every duty he has, on any day. */
export interface TallyPerson { key: string; rank: string; name: string; days: TallyDay[] }
export interface TallyRow extends TallyPerson { total: number; hol: number; cells: Record<string, { n: number; hol: number; codes: string[] }>; last: ISODate | null; next: ISODate | null }

export const bucketOf = (d: ISODate, by: Split): string => (by === 'm' ? d.slice(0, 7) : by === 'w' ? addDays(d, -((weekday(d) + 6) % 7)) : d);

export function cadrePeople(s: AppState): { people: TallyPerson[]; cols: TallyCol[] } {
  const cfg = dutyCfgOf(s.settings);
  const idx = dutyIndex(s);
  const used = new Set<string>();
  const people = screenCadre(s.cadreList || [], s.settings.lists).flatMap((c): TallyPerson[] => {
    const days = [...(idx.get(c.id) || [])].sort((a, b) => a[0].localeCompare(b[0])).flatMap(([d, x]): TallyDay[] => {
      const ids = [...x.roster.map((y) => y.svc), ...x.seat.map((y) => y.svc?.id ?? SEAT_COL)];
      if (!ids.length) return [];
      for (const id of ids) used.add(id);
      return [{ d, ids, codes: ids.map((id) => (id === SEAT_COL ? 'Σ' : serviceOf(cfg, id)?.svc.short || '?')), hol: isHol(s.settings, d) ? holName(s.settings, d) : '', n: countOf(s.dutyOnce, d, onceKeyOfCadre(c.id), ids.length) }];
    });
    return c.active || days.length ? [{ key: c.id, rank: rankTxt(c), name: c.last + ' ' + c.first, days }] : [];
  });
  const cols: TallyCol[] = [];
  for (const g of cfg.groups) for (const v of g.services) if (used.has(v.id) && !cols.some((y) => y.id === v.id)) cols.push({ id: v.id, short: v.short, name: v.name });
  if (used.has(SEAT_COL)) cols.push({ id: SEAT_COL, short: 'Σ', name: 'Θέσεις στρατιωτών' });
  return { people, cols };
}

export function soldierPeople(s: AppState, st: Map<number, DutyStat>): TallyPerson[] {
  const all = [...new Set([...st.values()].flatMap((x) => x.log.map((e) => e.d)))].sort();
  const { per } = dutyCheckCells(s, all);
  return s.people.filter((p) => p.active || st.get(p.id)?.log.length).map((p) => {
    const m = new Map<ISODate, TallyDay>();
    for (const e of st.get(p.id)?.log || []) {
      const x = m.get(e.d) || { d: e.d, ids: [], codes: (per.get(p.id)?.get(e.d) || []).map((c) => c.code), hol: e.h ? holName(s.settings, e.d) : '', n: 0 };
      x.ids.push(e.t || e.kind);
      x.n = countOf(s.dutyOnce, e.d, onceKeyOfPid(p.id), x.ids.length);
      m.set(e.d, x);
    }
    return { key: String(p.id), rank: rankTxt(p), name: p.last + ' ' + p.first, days: [...m.values()] };
  });
}

export function tallyRows(people: TallyPerson[], from: ISODate, to: ISODate, by: Split, today: ISODate): TallyRow[] {
  return people.map((p) => {
    const r: TallyRow = { ...p, days: p.days.filter((x) => x.d >= from && x.d <= to), total: 0, hol: 0, cells: {}, last: null, next: null };
    for (const x of p.days) if (x.d <= today) r.last = x.d; else r.next ??= x.d;
    for (const x of r.days) {
      const h = x.hol ? x.n : 0;
      r.total += x.n;
      r.hol += h;
      for (const id of by === 's' ? x.ids : [bucketOf(x.d, by)]) {
        const c = (r.cells[id] ??= { n: 0, hol: 0, codes: [] });
        c.n += by === 's' ? 1 : x.n;
        c.hol += h;
        c.codes.push(...x.codes);
      }
    }
    return r;
  });
}
/** Every day, week or month of the period, also the empty ones. */
export function bucketsOf(from: ISODate, to: ISODate, by: Split): string[] {
  const out = new Set<string>();
  for (let d = from; d <= to; d = addDays(d, 1)) out.add(bucketOf(d, by));
  return [...out];
}
