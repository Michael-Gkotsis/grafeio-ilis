// The duties of a cadre member for the card: the schedule and the soldiers' posts together, counted as the app counts.
//
// Purpose: `cadreDuty`: totals, months and the list of days.
// Does NOT: decide what counts (`dutyIndex`, «Μετρά για 1» of core/duty/dutyOnce, holidays of core/duty/holidays).
// Owner layer: core/card (pure).
// Why: a month here equals `monthCount` of the app (a test checks it); a cut month counts only its days in the range.
// Covering test: test/person-card-core.test.ts.
import { dutyIndex, type DayDuty } from '../cadre/dutyCount';
import { dutyCfgOf } from '../cadre/dutyCfg';
import { countOf, onceKeyOfCadre } from '../duty/dutyOnce';
import { isHol } from '../duty/holidays';
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import type { DutyData, DutyMonth } from './duty';
import { codeCaps } from './text';

/** The names of the duties of one day: the service of the schedule, or the post of the soldiers (its service when tied). */
function namesOf(s: AppState, day: DayDuty) {
  const services = dutyCfgOf(s.settings).groups.flatMap((g) => g.services);
  const roster = day.roster.map((r) => services.find((x) => x.id === r.svc)?.name || r.svc);
  const seat = day.seat.map((x) => x.svc?.name || x.label);
  return [...roster, ...seat].map(codeCaps);
}

/** The duties of cadre member `cid` in the days `from`..`to`. */
export function cadreDuty(s: AppState, cid: string, range: [ISODate, ISODate]): DutyData {
  const all = dutyIndex(s).get(cid);
  const days = [...(all || [])]
    .filter(([d, x]) => d >= range[0] && d <= range[1] && x.roster.length + x.seat.length > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([d, x]) => {
      const n = x.roster.length + x.seat.length;
      const counted = s.dutyOnce ? countOf(s.dutyOnce, d, onceKeyOfCadre(cid), n) : n;
      return { d, counted, hol: isHol(s.settings, d), names: namesOf(s, x) };
    });
  const byMonth = new Map<string, DutyMonth>();
  for (const x of days) {
    const ym = x.d.slice(0, 7);
    const m = byMonth.get(ym) || { ym, total: 0, byKey: {} };
    m.total += x.counted;
    for (const n of x.names) m.byKey[n] = (m.byKey[n] || 0) + 1;
    byMonth.set(ym, m);
  }
  const keys = [...new Set(days.flatMap((x) => x.names))].sort((a, b) => a.localeCompare(b, 'el'));
  return {
    total: days.reduce((n, x) => n + x.counted, 0),
    hol: days.reduce((n, x) => n + (x.hol ? x.counted : 0), 0),
    months: [...byMonth.values()],
    before: 0,
    names: new Map(keys.map((k) => [k, k])),
    days: days.flatMap((x) => x.names.map((place) => ({ d: x.d, place }))),
  };
}
