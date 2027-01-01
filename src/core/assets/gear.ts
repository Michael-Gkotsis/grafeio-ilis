// Weapons and vehicles of one office as counts only, and the sum of several offices.
//
// Purpose: `gearOf` (one line for each weapon type and each vehicle category) and `mergeWeapons` / `mergeVehicles`
//   (lines with the same name are one line).
// Does NOT: keep any item (a joined state has no register) or count what depends on the hour (the weapons out now and
//   the places of the room: core/armory/placesGear.ts).
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: a higher office sees totals by type and by office; the counts are small enough to travel with the joined state.
//   The rules are the ones of the office's own screens (typeStats.ts, vehicleKpis.ts).
// Covering test: test/levels-total-gear.test.ts.
import type { ISODate } from '../lib/dates';
import { upperKey } from '../lib/text';
import type { Gear, VehicleGear, WeaponGear } from '../model/gear';
import type { AppState } from '../model/state';
import { assetCfgOf, registry } from './assets';
import { typeStats } from './typeStats';
import { vehKpis } from './vehicleKpis';

export type { Gear, VehicleGear, WeaponGear };

type GearState = Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings' | 'assetLog'>;

export function gearOf(state: GearState, today: ISODate): Gear {
  const warn = assetCfgOf(state.settings).warnDays;
  const all = registry(state);
  const weapons = typeStats(all.filter((r) => !r.cat || r.cat.kind === 'weapon')).map(
    ({ title, total, held, free, repair }) => ({ name: title, total, held, free, repair }),
  );
  const byCat = new Map<string, { name: string; rows: typeof all }>();
  for (const r of all) {
    if (r.cat?.kind !== 'vehicle') continue;
    const at = byCat.get(r.cat.id) ?? { name: r.cat.name, rows: [] };
    at.rows.push(r);
    byCat.set(r.cat.id, at);
  }
  const vehicles = [...byCat.values()].map(({ name, rows }) => {
    const { total, avail, repair, immobile, due } = vehKpis(rows, state.assetLog, today, warn);
    return { name, total, avail, repair, immobile, due };
  });
  return { weapons, vehicles };
}

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });

/** Adds up lines of the same name (`upperKey`); the first spelling stays. The biggest first. */
function merge<T extends { name: string; total: number }>(lists: readonly T[][]): T[] {
  const byName = new Map<string, T>();
  for (const list of lists)
    for (const line of list) {
      const k = upperKey(line.name);
      const at = byName.get(k);
      if (!at) {
        byName.set(k, { ...line });
        continue;
      }
      const into = at as unknown as Record<string, number>;
      for (const [key, v] of Object.entries(line)) if (typeof v === 'number') into[key] += v;
    }
  return [...byName.values()].sort((a, b) => b.total - a.total || collator.compare(a.name, b.name));
}

export const mergeWeapons = (lists: readonly WeaponGear[][]): WeaponGear[] => merge(lists);
export const mergeVehicles = (lists: readonly VehicleGear[][]): VehicleGear[] => merge(lists);
