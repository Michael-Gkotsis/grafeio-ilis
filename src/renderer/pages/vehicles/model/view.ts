// The counts and the filters of the «Οχήματα» screen.
// Purpose: `vehKpis` (core/assets/vehicleKpis.ts) counts the vehicles for the head (total, available, immobile, repair, maintenance due, moving
//   today); `passesFilter` tells whether one row passes the chosen filter; `countList` lists the counts of the head.
// Does NOT: draw anything or read the store; the caller gives the rows, the log and today.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts vehKpis, #383, Michael 24/11). «Due» =
//   maintenance in ≤N days or at the reading, and all that is past the limit; «moving» = a km or fuel event today.
// Covering test: test/oximata-redesign.test.ts, test/vehicles.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import { movedOn, vehMaint } from '../../../../core/assets/vehicles';
import type { ISODate } from '../../../../core/lib/dates';
import type { AssetEvent } from '../../../../core/model/assets';

import { type VehicleKpis, vehKpis } from '../../../../core/assets/vehicleKpis';
export { vehKpis, type VehicleKpis };

/** The filter of the table: none, available, moving today, immobile, repair, maintenance due. */
export type VehicleFilter = '' | 'avail' | 'moving' | 'immobile' | 'repair' | 'due';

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

/** One count of the head: a number that is also a filter. */
export interface CountFilter {
  key: VehicleFilter;
  label: string;
  n: number;
  /** The colour of a number that is not zero. */
  tone?: 'bad' | 'warn';
  tip?: string;
}

/** How many counts stay on the line of a narrow window; the others are in «Άλλα ▾». */
export const NARROW_COUNTS = 4;

/** The counts in the order of the head: the same numbers and rules as the strip had. */
export const countList = (k: VehicleKpis, warn: number): CountFilter[] => [
  { key: '', label: 'Όλα', n: k.total, tip: 'Όλα τα οχήματα του μητρώου' },
  { key: 'avail', label: 'Διαθέσιμα', n: k.avail, tip: 'Λειτουργικά, όχι σε ακινησία ή επισκευή' },
  { key: 'repair', label: 'Προς επισκευή', n: k.repair, tone: 'bad' },
  {
    key: 'due',
    label: 'Συντήρηση',
    n: k.due,
    tone: 'warn',
    tip: 'Επόμενη συντήρηση σε ' + warn + ' μέρες ή στα χιλιόμετρα, και όσα έχουν περάσει το όριο',
  },
  { key: 'moving', label: 'Σε κίνηση', n: k.moving, tip: 'Με χιλιόμετρα ή γέμισμα σήμερα' },
  { key: 'immobile', label: 'Ακινησία', n: k.immobile, tone: 'bad' },
];
