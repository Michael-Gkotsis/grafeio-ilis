// The duties a cadre member would keep inside a new absence.
//
// Purpose: `cadreDutiesIn` lists his cadre-schedule duties and his soldier seats between two days (from today on), for the
//   question «Έχει N υπηρεσίες σε αυτές τις μέρες» and for the `free` option of the command `addCadreAbs`.
// Does NOT: change anything, and does not look at the days before today (they stay as history).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: Michael 4/12 (Q1): an absence put over his duties used to leave them in place with no word; the screen now asks.
// Covering test: test/cadre-abs-free.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { postBy } from '../duty/posts';
import { cadreStatusOf } from './cadre';
import { dutyCfgOf, serviceOf } from './dutyCfg';

/** One duty or seat inside the absence. `kind` 'duty' = cadre schedule (`id`), 'seat' = soldier post (`k`). */
export interface CadreDutyIn {
  date: ISODate;
  what: string;
  kind: 'duty' | 'seat';
  id?: string;
  k?: string;
}

/**
 * The duties of member `cid` between `from` and `to`, from `today` on, sorted by day then name. Empty when the kind of
 * status does not stop him (column `yp`, the same test as the eligibility check). `kind` is the code of the status.
 * Soldier seats count only when the member has a soldier number (`pid`) and the seat is not the twin of a schedule duty (`via`).
 * @decision Michael 4/12: past days stay as history.
 * @see test/cadre-abs-free.test.ts
 */
export function cadreDutiesIn(
  s: AppState,
  cid: string,
  kind: string,
  from: ISODate,
  to: ISODate,
  today: ISODate,
): CadreDutyIn[] {
  const c = (s.cadreList || []).find((x) => x.id === cid);
  if (!c) return [];
  if (cadreStatusOf({ id: '', cid, kind, from, to }, s.settings.lists).col === 'yp') return [];
  const cfg = dutyCfgOf(s.settings);
  const lo = from < today ? today : from;
  const out: CadreDutyIn[] = [];
  const via = new Set<string>();
  for (const x of s.cadreDuties || []) {
    if (x.cid !== cid || x.date < lo || x.date > to) continue;
    if (x.via) via.add(`${x.date}|${x.via}`);
    out.push({ date: x.date, what: serviceOf(cfg, x.svc)?.svc.name || x.svc, kind: 'duty', id: x.id });
  }
  if (c.pid != null) {
    for (const d of Object.keys(s.guards || {})) {
      if (d < lo || d > to) continue;
      for (const k of Object.keys(s.guards[d])) {
        if (s.guards[d][k] === c.pid && !via.has(`${d}|${k}`))
          out.push({ date: d, what: postBy(s, k)?.label || k, kind: 'seat', k });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.what.localeCompare(b.what));
}
