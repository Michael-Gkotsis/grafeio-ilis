// «Έλεγχος» of the cadre duties: how many duties each member has in a range of days (@decision pending, prototype).
import { type ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { countOf, onceKeyOfCadre } from '../duty/dutyOnce';
import { holName, isHol } from '../duty/holidays';
import { dutyIndex } from './dutyCount';
import { dutyCfgOf, serviceOf } from './dutyCfg';
import { screenCadre } from './rankOrder';

/** The id of the column «Σ»: posts of the soldiers done by hand. */
export const SEAT_COL = '_seat';
export interface TallyCol { id: string; short: string; name: string }
export interface TallyDay { d: ISODate; codes: string[]; hol: string; n: number }
export interface TallyRow {
  c: Cadre;
  total: number;
  hol: number;
  bySvc: Record<string, number>;
  byMonth: Record<string, { n: number; hol: number }>;
  last: ISODate | null;
  next: ISODate | null;
  days: TallyDay[];
}
export interface Tally { cols: TallyCol[]; months: string[]; rows: TallyRow[] }

export function cadreTally(s: AppState, from: ISODate, to: ISODate, today: ISODate): Tally {
  const cfg = dutyCfgOf(s.settings);
  const idx = dutyIndex(s);
  const used = new Set<string>();
  const months = new Set<string>();
  const rows = screenCadre(s.cadreList || [], s.settings.lists).flatMap((c): TallyRow[] => {
    const r: TallyRow = { c, total: 0, hol: 0, bySvc: {}, byMonth: {}, last: null, next: null, days: [] };
    for (const [d, x] of [...(idx.get(c.id) || [])].sort((a, b) => a[0].localeCompare(b[0]))) {
      const ids = [...x.roster.map((y) => y.svc), ...x.seat.map((y) => y.svc?.id ?? SEAT_COL)];
      if (!ids.length) continue;
      if (d <= today) r.last = d;
      else r.next ??= d;
      if (d < from || d > to) continue;
      const n = countOf(s.dutyOnce, d, onceKeyOfCadre(c.id), ids.length);
      const h = isHol(s.settings, d);
      const ym = d.slice(0, 7);
      const m = (r.byMonth[ym] ??= { n: 0, hol: 0 });
      months.add(ym);
      r.total += n;
      m.n += n;
      if (h) { r.hol += n; m.hol += n; }
      for (const id of ids) { r.bySvc[id] = (r.bySvc[id] || 0) + 1; used.add(id); }
      r.days.push({ d, codes: ids.map((id) => (id === SEAT_COL ? 'Σ' : serviceOf(cfg, id)?.svc.short || '?')), hol: h ? holName(s.settings, d) : '', n });
    }
    return c.active || r.total ? [r] : [];
  });
  const cols: TallyCol[] = [];
  for (const g of cfg.groups) for (const v of g.services) if (used.has(v.id) && !cols.some((y) => y.id === v.id)) cols.push({ id: v.id, short: v.short, name: v.name });
  if (used.has(SEAT_COL)) cols.push({ id: SEAT_COL, short: 'Σ', name: 'Θέσεις στρατιωτών' });
  return { cols, months: [...months].sort(), rows };
}
