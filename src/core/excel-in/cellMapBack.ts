// The back page of the ΗΚΑΙ in the template map (step 5c).
//
// Purpose: the map cell `back` (a cell of the form that takes something from the back page of the app's ΗΚΑΙ): the
//   items it may name (`BACK_SECS`, `BACK_ONES`) with their Greek names, the cells the user picked for an item
//   (`backSlots`, `backOld`), what the map has and what is missing (`backSums`, `backMissing`, `backOff`), the
//   «not on this form» keys (`BACK_SKIP`, `backSkipped`) and the label of a cell (`backSlotLabel`).
// Does NOT: give the value of a cell. A section with several cells wraps its lines to the width of the column, so the
//   values are made in main (main/shared/forms/cellBack.ts); `mapValues` gives no value for these cells.
// Owner layer: core/excel-in (pure).
// Why: a section of the day's changes (εγγραφές, διαγραφές, άδειες, ποινές, αιτήσεις, λοιπά) is ONE cell on some
//   forms (all the lines of the day in it, one below the other) and SEVERAL cells on others (the rows of the form: one
//   text line in each cell, `i` = 0, 1, 2… from top to bottom, and a change that does not fit the width goes on in the
//   next cell). A single item (officers of the day, Λ/Υ, Δ/Υ, guards, vehicles, accidents) is one cell with what the
//   app's own form writes there. The export says every item of the day with no cell, unless the user said «δεν μπαίνουν
//   σε αυτό το έντυπο» (`CellMap.skip` with the key `back:<item>`). An older version cannot read a map with a `back`
//   cell and does not use it.
// Covering test: test/cell-map-back.test.ts.
import type { Settings } from '../model/settings';
import { hkOn } from '../model/settingsAccess';
import { BACK_ITEMS, BACK_SECS, isBackItem, isBackSec, type BackItem } from './cellMapBackItems';
import type { MapSlot } from './cellMapTypes';

export {
  BACK_ITEMS,
  BACK_ONES,
  BACK_SECS,
  isBackItem,
  isBackSec,
  type BackItem,
  type BackOne,
  type BackSec,
} from './cellMapBackItems';

/** A map cell of the back page. */
export type BackSlot = MapSlot & { t: 'back' };
/** True for a map cell of the back page. */
export const isBackSlot = (slot: MapSlot): slot is BackSlot => slot.t === 'back';

/** The Greek name of each item, for the select of the screen and the warnings of the export. */
export const BACK_LABEL: Record<BackItem, string> = {
  enroll: '1. Εγγραφές',
  delete: '2. Διαγραφές',
  leaves: '3. Άδειες',
  punish: '4. Ποινές',
  requests: '5. Αιτήσεις',
  misc: '6. Λοιπά',
  off: 'Αξιωματικοί υπηρεσίας',
  ly: 'Λ/Υ: βαθμός και όνομα (με το «Λ/Υ:» μπροστά)',
  lyN: 'Λ/Υ: βαθμός και όνομα',
  dy: 'Δ/Υ: βαθμός και όνομα (με το «Δ/Υ:» μπροστά)',
  dyN: 'Δ/Υ: βαθμός και όνομα',
  night: 'Νυκτοφρουρές (αριθμός)',
  day24: '24ωρες υπηρεσίες (αριθμός)',
  vType: 'Οχήματα: είδος',
  vProv: 'Οχήματα: προβλέπονται',
  vKin: 'Οχήματα: σε κίνηση',
  vMaint: 'Οχήματα: για συντήρηση',
  vDmg: 'Οχήματα: λόγω βλάβης',
  accT: 'Ατυχήματα: ολικές ζημιές',
  accP: 'Ατυχήματα: μερικές ζημιές',
  accM: 'Ατυχήματα: σε άνδρες',
};
/** A short name of each item, for the cells of the picture and the lists of the summary. */
export const BACK_SHORT: Record<BackItem, string> = {
  enroll: 'Εγγραφές',
  delete: 'Διαγραφές',
  leaves: 'Άδειες',
  punish: 'Ποινές',
  requests: 'Αιτήσεις',
  misc: 'Λοιπά',
  off: 'Αξκοί υπηρεσίας',
  ly: 'Λ/Υ',
  lyN: 'Λ/Υ',
  dy: 'Δ/Υ',
  dyN: 'Δ/Υ',
  night: 'Νυκτοφρουρές',
  day24: '24ωρες',
  vType: 'Οχήματα: είδος',
  vProv: 'Οχ.: προβλ.',
  vKin: 'Οχ.: κίνηση',
  vMaint: 'Οχ.: συντήρ.',
  vDmg: 'Οχ.: βλάβη',
  accT: 'Ατυχ.: ολικές',
  accP: 'Ατυχ.: μερικές',
  accM: 'Ατυχ.: άνδρες',
};
/** The items in the groups the select of the screen shows. */
export const BACK_GROUPS: { label: string; items: readonly BackItem[] }[] = [
  { label: 'Μεταβολές της μέρας', items: BACK_SECS },
  { label: 'Όργανα υπηρεσίας', items: ['off', 'ly', 'lyN', 'dy', 'dyN'] },
  { label: 'Φρουρές', items: ['night', 'day24'] },
  { label: 'Οχήματα', items: ['vType', 'vProv', 'vKin', 'vMaint', 'vDmg'] },
  { label: 'Ατυχήματα', items: ['accT', 'accP', 'accM'] },
];

// «Λ/Υ» with or without the word in front is the same item for the question «does it have a cell?»
const SAME: Partial<Record<BackItem, BackItem>> = { lyN: 'ly', dyN: 'dy' };
/** The item that answers «does it have a cell?»: `lyN` counts as `ly`, `dyN` as `dy`. */
export const backKey = (item: BackItem): BackItem => SAME[item] || item;

/** The start of a `CellMap.skip` key that says an item is not on this form (`back:<item>`). */
export const BACK_SKIP = 'back:';
/** The items the user said are not on this form. Keys of other kinds and unknown items are left out. */
export const backSkipped = (skip: string[] | undefined): Set<BackItem> =>
  new Set(
    (skip || [])
      .filter((key) => key.startsWith(BACK_SKIP))
      .map((key) => key.slice(BACK_SKIP.length))
      .filter(isBackItem),
  );

const place = (ref: string): { r: number; c: number } => {
  const parts = /^([A-Z]+)(\d+)$/.exec(ref)!;
  return { r: Number(parts[2]), c: parts[1].split('').reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0) };
};
const byPlace = (a: string, b: string): number => {
  const first = place(a);
  const second = place(b);
  return first.r - second.r || first.c - second.c;
};

/**
 * The cells the user picked for an item. A section: the cells go on after the cells it already has (from top to
 * bottom). A single item: only the first cell.
 * @param slots the cells of the map as the shown sheet sees them (its own cells have no sheet name)
 * @param refs the picked cells, A1 references
 */
export function backSlots(slots: MapSlot[], refs: string[], item: BackItem): MapSlot[] {
  const sorted = [...refs].sort(byPlace);
  if (!isBackSec(item)) return sorted.slice(0, 1).map((ref): MapSlot => ({ ref, t: 'back', item, i: 0 }));
  const picked = new Set(refs);
  const next = slots.reduce(
    (max, slot) =>
      slot.t === 'back' && slot.item === item && (slot.sheet || !picked.has(slot.ref))
        ? Math.max(max, slot.i + 1)
        : max,
    0,
  );
  return sorted.map((ref, j): MapSlot => ({ ref, t: 'back', item, i: next + j }));
}

/**
 * A single item has one cell: when it goes into a new cell, its old cell leaves the map.
 * @returns the old cells of `slots` that leave because of the new cells `add`
 */
export const backOld = (slots: MapSlot[], add: MapSlot[]): MapSlot[] =>
  slots.filter(
    (old) =>
      old.t === 'back' &&
      !isBackSec(old.item) &&
      add.some(
        (fresh) =>
          fresh.t === 'back' &&
          backKey(fresh.item) === backKey(old.item) &&
          (fresh.ref !== old.ref || (fresh.sheet || '') !== (old.sheet || '')),
      ),
  );

/** One line of the summary: an item of the back page and how many cells it has in the map. */
export interface BackSum {
  item: BackItem;
  label: string;
  cells: number;
}

/** What the map has from the back page (on every sheet) and with how many cells, in the order of `BACK_ITEMS`. */
export function backSums(slots: MapSlot[]): BackSum[] {
  const cells = slots.reduce(
    (count, slot) => (slot.t === 'back' ? count.set(slot.item, (count.get(slot.item) || 0) + 1) : count),
    new Map<BackItem, number>(),
  );
  return BACK_ITEMS.filter((item) => cells.has(item)).map((item) => ({
    item,
    label: BACK_LABEL[item],
    cells: cells.get(item)!,
  }));
}

/**
 * The items with no cell and no «not on this form» answer. «Λ/Υ» and «Δ/Υ» count with either of their two forms, so
 * `lyN` and `dyN` are never in the result.
 */
export function backMissing(slots: MapSlot[], skip: string[] | undefined): BackItem[] {
  const have = new Set(slots.flatMap((slot) => (slot.t === 'back' ? [backKey(slot.item)] : [])));
  const skipped = backSkipped(skip);
  return BACK_ITEMS.filter((item) => backKey(item) === item && !have.has(item) && !skipped.has(item));
}

/**
 * The items the unit switched off in the ΗΚΑΙ settings (guards, vehicles, accidents). The app never writes them, so
 * the screen does not show them as «with no cell».
 */
export const backOff = (settings: Settings): BackItem[] => [
  ...(hkOn(settings, 'grd') ? [] : (['night', 'day24'] as const)),
  ...(hkOn(settings, 'veh') ? [] : (['vType', 'vProv', 'vKin', 'vMaint', 'vDmg'] as const)),
  ...(hkOn(settings, 'acc') ? [] : (['accT', 'accP', 'accM'] as const)),
];

/**
 * Which row of its section a cell is: the place of its number `i` among the numbers the section has in the map, with
 * no holes (the same idea as `listRank` for the lists).
 */
export function backRank(slots: MapSlot[]): (slot: { item: BackItem; i: number }) => number {
  const numbers = slots.reduce(
    (byItem, slot) =>
      slot.t === 'back' ? byItem.set(slot.item, (byItem.get(slot.item) || new Set<number>()).add(slot.i)) : byItem,
    new Map<BackItem, Set<number>>(),
  );
  const order = new Map([...numbers].map(([item, set]) => [item, [...set].sort((a, b) => a - b)] as const));
  return (slot) => Math.max(0, (order.get(slot.item) || []).indexOf(slot.i));
}

/** What a `back` cell says, for the screen: «Πίσω σελίδα: 3. Άδειες · γραμμή 2» (the row only for a section with rows). */
export function backSlotLabel(slot: BackSlot, slots?: MapSlot[]): string {
  const rows =
    !!slots &&
    isBackSec(slot.item) &&
    slots.filter((other) => other.t === 'back' && other.item === slot.item).length > 1;
  return 'Πίσω σελίδα: ' + BACK_LABEL[slot.item] + (rows ? ' · γραμμή ' + (backRank(slots!)(slot) + 1) : '');
}
