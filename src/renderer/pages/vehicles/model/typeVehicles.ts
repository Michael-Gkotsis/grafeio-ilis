// The kinds and the groups of «Οχήματα» «Ανά τύπο» (PR 2.34, Michael Q13 = A): kinds at the left, the vehicles of one kind at the right.
// Purpose: pure functions that turn the filtered vehicle rows into (1) one line per kind of vehicle (category) with its numbers,
//   (2) the groups of ONE kind: «Προς επισκευή», «Ακινησία», «Συντήρηση σε ≤N μέρες», then the rest, (3) the rows in the order
//   they are drawn (for ↑/↓).
// Does NOT: draw anything, read the store or hold a choice (useTypeVehicles.ts holds them).
// Owner layer: renderer/pages/vehicles/model. Why: the vehicles that need a service must not hide among the others. The 30-day
//   rule is the one the app already uses (`vehMaint`, `warnDays`): «due» = `soon` or `overdue`, as in the strip (`vehKpis`).
// Covering test: test/pr234-type-vehicles.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import { vehMaint } from '../../../../core/assets/vehicles';
import type { ISODate } from '../../../../core/lib/dates';
import type { AssetCat } from '../../../../core/model/assets';

/** The group of a vehicle. A vehicle is in ONE group, the first that fits: repair, immobile, maintenance due, the rest. */
export type VehicleGroupKey = 'repair' | 'immobile' | 'due' | 'rest';

/** The numbers of one kind of vehicle (a category of the register). */
export interface VehicleKind {
  /** The id of the category. */
  key: string;
  title: string;
  total: number;
  repair: number;
  immobile: number;
  due: number;
}

/** The vehicles of one group of one kind. */
export interface VehicleGroup {
  key: VehicleGroupKey;
  title: string;
  rows: AssetRow[];
}

/** Which group the row is in. `warn` = days before the maintenance date (`warnDays`). */
export function groupOf(r: AssetRow, today: ISODate, warn: number): VehicleGroupKey {
  if (r.a.state === 'repair') return 'repair';
  if (r.a.state === 'immobile') return 'immobile';
  const st = vehMaint(r.a, r.cat, today, warn).st;
  return st === 'soon' || st === 'overdue' ? 'due' : 'rest';
}

/**
 * One line for each kind, in the order of the categories (a kind with no vehicle stays, with total 0). One pass over the rows.
 * @see test/pr234-type-vehicles.test.ts
 */
export function vehicleKinds(rows: AssetRow[], cats: AssetCat[], today: ISODate, warn: number): VehicleKind[] {
  const out = cats.map((c) => ({ key: c.id, title: c.name, total: 0, repair: 0, immobile: 0, due: 0 }));
  const byKey = new Map(out.map((k) => [k.key, k]));
  for (const r of rows) {
    const k = byKey.get(r.a.cat);
    if (!k) continue;
    k.total++;
    const g = groupOf(r, today, warn);
    if (g !== 'rest') k[g]++;
  }
  return out;
}

/** «15 · επισκ. 3 · ακιν. 1 · συντ. 2»: the total, then only the numbers that are not zero. */
export function kindNote(k: Pick<VehicleKind, 'total' | 'repair' | 'immobile' | 'due'>): string {
  return [
    String(k.total),
    k.repair ? 'επισκ. ' + k.repair : '',
    k.immobile ? 'ακιν. ' + k.immobile : '',
    k.due ? 'συντ. ' + k.due : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The kind to show: the chosen one when it has vehicles, else the first kind that has some, else the first. `null` = no kinds. */
export function activeKind(kinds: VehicleKind[], chosen: string): string | null {
  const c = kinds.find((k) => k.key === chosen);
  if (c && c.total > 0) return c.key;
  return (kinds.find((k) => k.total > 0) || kinds[0])?.key ?? null;
}

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });
const plateOf = (r: AssetRow): string => r.a.plate || r.a.no || '';

const ORDER: VehicleGroupKey[] = ['repair', 'immobile', 'due', 'rest'];

/** «Προς επισκευή», «Ακινησία», «Συντήρηση σε ≤30 μέρες», «Λοιπά οχήματα». */
const titleOf = (k: VehicleGroupKey, warn: number): string =>
  k === 'repair'
    ? 'Προς επισκευή'
    : k === 'immobile'
      ? 'Ακινησία'
      : k === 'due'
        ? 'Συντήρηση σε ≤' + warn + ' μέρες'
        : 'Λοιπά οχήματα';

/** The groups of ONE kind that are not empty, urgent first; inside a group by plate. */
export function vehicleGroups(rows: AssetRow[], kind: string | null, today: ISODate, warn: number): VehicleGroup[] {
  if (kind === null) return [];
  const by = new Map<VehicleGroupKey, AssetRow[]>();
  for (const r of rows) {
    if (r.a.cat !== kind) continue;
    const g = groupOf(r, today, warn);
    const list = by.get(g);
    if (list) list.push(r);
    else by.set(g, [r]);
  }
  return ORDER.flatMap((key) => {
    const list = by.get(key);
    return list
      ? [{ key, title: titleOf(key, warn), rows: list.sort((a, b) => collator.compare(plateOf(a), plateOf(b))) }]
      : [];
  });
}

/** The numbers after a group title: «3 οχήματα». */
export const groupNote = (g: Pick<VehicleGroup, 'rows'>): string =>
  g.rows.length + (g.rows.length === 1 ? ' όχημα' : ' οχήματα');

/** The rows in the order they are drawn: only the rows of the open groups, no more than `limit` of each. */
export function drawnVehicles(
  groups: VehicleGroup[],
  isOpen: (g: VehicleGroup) => boolean,
  limit: (g: VehicleGroup) => number,
): AssetRow[] {
  return groups.flatMap((g) => (isOpen(g) ? g.rows.slice(0, limit(g)) : []));
}
