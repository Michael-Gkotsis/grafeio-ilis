// The one list of «Οχήματα»: a band for each kind, the urgent vehicles first in it.
// Purpose: pure functions that turn the filtered vehicle rows into (1) one band per kind of vehicle (category) with its words,
//   (2) the order inside a band (repair, immobile, maintenance due, the rest, by plate) and (3) the rows in the order they
//   are drawn (for ↑/↓).
// Does NOT: draw anything, read the store or hold a choice (useVehicleList.ts holds them).
// Owner layer: renderer/pages/vehicles/model. Why: the vehicles that need a service must not hide among the others. The
//   30-day rule is the one the app already uses (`vehMaint`, `warnDays`): «due» = `soon` or `overdue`, as in the counts.
// Covering test: test/pr234-type-vehicles.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import { vehMaint } from '../../../../core/assets/vehicles';
import type { ISODate } from '../../../../core/lib/dates';
import type { AssetCat } from '../../../../core/model/assets';

/** The place of a vehicle in its band. A vehicle is in ONE group, the first that fits. */
export type VehicleGroupKey = 'repair' | 'immobile' | 'due' | 'rest';

/** One kind of vehicle (a category of the register) with the vehicles shown under it. */
export interface VehicleBand {
  /** The id of the category. */
  key: string;
  title: string;
  /** «4, 3 διαθέσιμα, 1 προς επισκευή»: counted on all vehicles of the kind, also the ones a filter hides. */
  note: string;
  /** The shown vehicles, urgent first. */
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
 * «κανένα», «2, διαθέσιμα», «3, κανένα διαθέσιμο», then the numbers that are not zero:
 * «4, 3 διαθέσιμα, 1 προς επισκευή, 1 συντήρηση».
 */
export function bandNote(total: number, avail: number, repair = 0, due = 0): string {
  if (!total) return 'κανένα';
  const free =
    avail === total
      ? total + (total === 1 ? ', διαθέσιμο' : ', διαθέσιμα')
      : total + ', ' + (avail ? avail + (avail === 1 ? ' διαθέσιμο' : ' διαθέσιμα') : 'κανένα διαθέσιμο');
  return [free, repair ? repair + ' προς επισκευή' : '', due ? due + ' συντήρηση' : ''].filter(Boolean).join(', ');
}

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });
const plateOf = (r: AssetRow): string => r.a.plate || r.a.no || '';

const ORDER: VehicleGroupKey[] = ['repair', 'immobile', 'due', 'rest'];

/** The rows of one kind: urgent first, inside a group by plate. */
export function urgentFirst(rows: AssetRow[], today: ISODate, warn: number): AssetRow[] {
  return rows
    .map((r) => ({ r, g: ORDER.indexOf(groupOf(r, today, warn)) }))
    .sort((x, y) => x.g - y.g || collator.compare(plateOf(x.r), plateOf(y.r)))
    .map((x) => x.r);
}

/** What `vehicleBands` reads. `kind` '' = every kind; `narrowed` = a search or a filter is on. */
export interface BandInput {
  shown: AssetRow[];
  all: AssetRow[];
  cats: AssetCat[];
  kind: string;
  narrowed: boolean;
  today: ISODate;
  warn: number;
}

/**
 * One band for each kind, in the order of the categories. A kind with no vehicle stays («κανένα»), but while a search or a
 * filter is on only the kinds with a match show.
 * @see test/pr234-type-vehicles.test.ts
 */
export function vehicleBands({ shown, all, cats, kind, narrowed, today, warn }: BandInput): VehicleBand[] {
  return cats
    .filter((c) => !kind || c.id === kind)
    .flatMap((c) => {
      const rows = shown.filter((r) => r.a.cat === c.id);
      if (narrowed && !rows.length) return [];
      const of = all.filter((r) => r.a.cat === c.id);
      const avail = of.filter((r) => r.a.state === 'ok').length;
      const groups = of.map((r) => groupOf(r, today, warn));
      const count = (g: VehicleGroupKey) => groups.filter((x) => x === g).length;
      const note = bandNote(of.length, avail, count('repair'), count('due'));
      return [{ key: c.id, title: c.name, note, rows: urgentFirst(rows, today, warn) }];
    });
}

/** The rows in the order they are drawn: only of the open bands, no more than `limit` of each. */
export function drawnVehicles(
  bands: VehicleBand[],
  isOpen: (b: VehicleBand) => boolean,
  limit: (b: VehicleBand) => number,
): AssetRow[] {
  return bands.flatMap((b) => (isOpen(b) ? b.rows.slice(0, limit(b)) : []));
}
