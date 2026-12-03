// The counts and the filters of the «Οχήματα» screen.
// Purpose: `vehKpis` counts the vehicles for the strip on top (total, available, immobile, repair, maintenance due, moving
//   today); `passesFilter` tells whether one row passes the chosen filter; `FILTERS` lists the filters of the menu «Κατάσταση».
// Does NOT: draw anything or read the store; the caller gives the rows, the log and today.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts vehKpis, #383, Michael 24/11). «Due» =
//   maintenance in ≤N days or at the reading, and all that is past the limit; «moving» = a km or fuel event today.
// Covering test: test/oximata-redesign.test.ts, test/vehicles.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import { movedOn, vehMaint } from '../../../../core/assets/vehicles';
import type { ISODate } from '../../../../core/lib/dates';
import type { AssetEvent } from '../../../../core/model/assets';

/** The filter of the table: none, available, moving today, immobile, repair, maintenance due. */
export type VehicleFilter = '' | 'avail' | 'moving' | 'immobile' | 'repair' | 'due';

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

/** Does the row pass the filter? An empty filter lets everything pass. */
export function passesFilter(
  f: VehicleFilter,
  r: AssetRow,
  log: AssetEvent[] | undefined,
  today: ISODate,
  warn: number,
): boolean {
  if (!f) return true;
  if (f === 'avail') return r.a.state === 'ok';
  if (f === 'moving') return movedOn(r.a, log, today);
  if (f === 'immobile') return r.a.state === 'immobile';
  if (f === 'repair') return r.a.state === 'repair';
  return ['soon', 'overdue'].includes(vehMaint(r.a, r.cat, today, warn).st);
}

/** The filters of the menu «Κατάσταση»: the filter, its label and the count it shows. */
export const filterList = (k: VehicleKpis, warn: number): [VehicleFilter, string, number][] => [
  ['', 'Όλα', k.total],
  ['avail', 'Διαθέσιμα', k.avail],
  ['moving', 'Σε κίνηση σήμερα', k.moving],
  ['immobile', 'Ακινησία', k.immobile],
  ['repair', 'Προς επισκευή', k.repair],
  ['due', 'Συντήρηση σε ≤' + warn + ' μέρες', k.due],
];
