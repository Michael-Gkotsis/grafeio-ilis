// The places of one day that the auto-fill of the cadre has to fill, in the order in which it fills them.
//
// Purpose: `seatService` (the schedule service a «Μόνο στελέχη» post counts as) and `dayPlaces`: group by group, first the
//   services of the schedule, then the empty «Μόνο στελέχη» posts of the group. When some place of the day asks for a value
//   of an own field, those places come first («Αυστηρά», then «Χαλαρά»), so that the few who have it are not used elsewhere.
// Does NOT: choose a member (dutyFill.ts does) or look at what the run has already put.
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: Michael 1/1/2027 (own fields on the services). With no `need` anywhere the order is the one the fill always had.
// Covering tests: test/cadre-duty-fill.test.ts, test/own-fields-duty-cadre.test.ts.
import type { ISODate } from '../lib/dates';
import type { CadreDutyCfg, CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { cadreOnlyOn, type CadreOnly } from '../duty/cadreOnly';
import { runsOn } from './dutyCfg';

/** The service of the schedule that a «Μόνο στελέχη» post counts as: `as`, else the first of the group; no days, no limit of people. */
export function seatService(cfg: CadreDutyCfg, co: CadreOnly): CadreService {
  const g = cfg.groups.find((x) => x.id === co.group);
  const v = g?.services.find((x) => x.id === co.as) || g?.services[0];
  const need = co.need ?? v?.need;
  return v
    ? { ...v, perDay: 1e6, days: undefined, ...(need ? { need } : {}) }
    : { id: '_seat', name: co.label, short: co.label, perDay: 1e6, h24: true, hkCol: '', ...(need ? { need } : {}) };
}

/** One service or post of a day: `k` = a «Μόνο στελέχη» post (one place), else a service with `missing` places. */
export interface DayPlace {
  group: string;
  svc: CadreService;
  k?: string;
  missing: number;
}

/** What `dayPlaces` needs besides the day: the posts by group, the posts tied to a service, and the duties by «day|service». */
export interface PlaceSource {
  s: AppState;
  cfg: CadreDutyCfg;
  seatsOnly: boolean;
  seatsBy: Map<string, { k: string; svc: CadreService }[]>;
  linkedBy: Map<string, string[]>;
  by: Map<string, { via?: string }[]>;
}

const rank = (x: DayPlace): number => (x.svc.need ? (x.svc.need.loose ? 1 : 0) : 2);

/** The places of day `d` in the order of the fill. */
export function dayPlaces(p: PlaceSource, d: ISODate): DayPlace[] {
  const live = cadreOnlyOn(p.s.settings, d); // a post of a duty that has not started yet or has ended is no place
  const out = p.cfg.groups.flatMap((g): DayPlace[] => {
    const services = p.seatsOnly ? [] : g.services.filter((v) => runsOn(v, d));
    return [
      ...services.map((v) => {
        // a «Μόνο στελέχη» post tied to this service is one of its places (the post itself fills it); posts that already have an entry (via) count already
        const have = p.by.get(d + '|' + v.id) || [];
        const tied = (p.linkedBy.get(v.id) || []).filter((k) => live.has(k) && !have.some((x) => x.via === k)).length;
        return { group: g.id, svc: v, missing: v.perDay - have.length - tied };
      }),
      // the posts of the «Μόνο στελέχη» services of this group, after its services: only the empty ones
      ...(p.seatsBy.get(g.id) || [])
        .filter((x) => live.has(x.k) && !p.s.guards[d]?.[x.k])
        .map((x) => ({ group: g.id, svc: x.svc, k: x.k, missing: 1 })),
    ];
  });
  return out.some((x) => x.svc.need) ? out.sort((a, b) => rank(a) - rank(b)) : out;
}
