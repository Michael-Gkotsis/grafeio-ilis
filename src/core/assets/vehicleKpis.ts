// The counts of a list of vehicles.
//
// Purpose: `vehKpis` (total, available, immobile, repair, maintenance due, moving today).
// Does NOT: filter or draw (renderer/pages/vehicles).
// Owner layer: core/assets (pure). Why: the strip of «Οχήματα» and the totals of a higher office (gear.ts) must count the
//   same way. «Due» = maintenance in ≤N days or at the reading, and all that is past the limit; «moving» = a km or fuel
//   event today.
// Covering tests: test/oximata-redesign.test.ts, test/levels-total-gear.test.ts.
import type { ISODate } from '../lib/dates';
import type { AssetEvent } from '../model/assets';
import type { AssetRow } from './assets';
import { movedOn, vehMaint } from './vehicles';

/** The numbers of the strip. */
export interface VehicleKpis {
  total: number;
  avail: number;
  immobile: number;
  repair: number;
  due: number;
  moving: number;
}

/** @param warn the days before the maintenance date from which a vehicle counts as «due» (`warnDays` of the settings) */
export function vehKpis(rows: AssetRow[], log: AssetEvent[] | undefined, today: ISODate, warn: number): VehicleKpis {
  return rows.reduce<VehicleKpis>(
    (o, r) => {
      const st = vehMaint(r.a, r.cat, today, warn).st;
      return {
        ...o,
        avail: o.avail + (r.a.state === 'ok' ? 1 : 0),
        immobile: o.immobile + (r.a.state === 'immobile' ? 1 : 0),
        repair: o.repair + (r.a.state === 'repair' ? 1 : 0),
        moving: o.moving + (movedOn(r.a, log, today) ? 1 : 0),
        due: o.due + (st === 'soon' || st === 'overdue' ? 1 : 0),
      };
    },
    { total: rows.length, avail: 0, immobile: 0, repair: 0, due: 0, moving: 0 },
  );
}
