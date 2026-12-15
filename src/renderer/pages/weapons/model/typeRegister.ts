// The numbers and the groups of «Μητρώο όπλων» «Ανά τύπο» (PR 2.33, Michael Q13 = A): types at the left, racks at the right.
// Purpose: pure functions that turn the filtered rows of the register into (1) one line per weapon type with its numbers,
//   (2) the groups by rack of one type, (3) the rows in the order they are drawn (for ↑/↓).
// Does NOT: draw anything, read the store or hold a choice (useTypeRegister.ts holds them).
// Owner layer: renderer/pages/weapons/model. Why: «how many G3A3 are free» and «what is in rack E» must be one look, not a
//   filter and a count over 488 rows. The numbers are counted once per change of the rows, never per row drawn.
// Covering test: test/pr233-type-register.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import { normGreek } from '../../../../core/lib/text';
import { normRack, rackKey, seatTxt } from '../../../../core/weapons/weaponKeys';

/** Title of the type of a weapon that has none. */
export const NO_TYPE = 'Χωρίς τύπο';
/** Title of the last group: weapons with no rack. */
export const NO_RACK = 'Χωρίς οπλοβαστό';
/** Key of the last group. */
export const NO_RACK_KEY = '';

/** The numbers of one weapon type. `held` = person or cadre (as the chip «Χρεωμένα»), `free` = nobody, `repair` = repair or immobile. */
export interface TypeStat {
  /** `normGreek(type)`, the same key as the «Τύπος» menu. */
  key: string;
  title: string;
  total: number;
  held: number;
  free: number;
  repair: number;
}

/** The weapons of one rack in one type. */
export interface RackGroup {
  /** `rackKey`, `NO_RACK_KEY` for the weapons with no rack. */
  key: string;
  title: string;
  rows: AssetRow[];
  held: number;
}

/** The type key of a row. */
export const typeKeyOf = (r: AssetRow): string => normGreek(r.a.type || '');

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });

/**
 * One line for each type of the rows, the biggest type first (then by name). One pass over the rows.
 * @see test/pr233-type-register.test.ts
 */
export function typeStats(rows: AssetRow[]): TypeStat[] {
  const byKey = new Map<string, TypeStat>();
  for (const r of rows) {
    const k = typeKeyOf(r);
    let s = byKey.get(k);
    if (!s) {
      s = { key: k, title: r.a.type || NO_TYPE, total: 0, held: 0, free: 0, repair: 0 };
      byKey.set(k, s);
    }
    s.total++;
    const h = r.a.holder?.k;
    if (h === 'person' || h === 'cadre') s.held++;
    else if (!h) s.free++;
    if (r.a.state === 'repair' || r.a.state === 'immobile') s.repair++;
  }
  return [...byKey.values()].sort((a, b) => b.total - a.total || collator.compare(a.title, b.title));
}

/** «270 · χρ. 250 · αχρ. 18 · επισκ. 2»: the total, then only the numbers that are not zero. */
export function typeNote(s: Pick<TypeStat, 'total' | 'held' | 'free' | 'repair'>): string {
  return [
    String(s.total),
    s.held ? 'χρ. ' + s.held : '',
    s.free ? 'αχρ. ' + s.free : '',
    s.repair ? 'επισκ. ' + s.repair : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The type to show: the chosen one when the rows still have it, else the first (the biggest). `null` = no rows. */
export function activeType(stats: TypeStat[], chosen: string | null): string | null {
  if (chosen !== null && stats.some((s) => s.key === chosen)) return chosen;
  return stats.length ? stats[0].key : null;
}

/** Seat order inside a rack: by the seat number (Ε 2 before Ε 10), then by the weapon number. */
const bySeatThenNo = (a: AssetRow, b: AssetRow): number =>
  collator.compare(String(a.a.wpos || ''), String(b.a.wpos || '')) || collator.compare(a.a.no, b.a.no);

/**
 * The groups by rack of ONE type: racks in natural order, the weapons with no rack last. Rows keep the order of seats.
 * `rackWord` is the unit's word for a rack («ΟΠΛΟΒΑΣΤΟ»).
 */
export function rackGroups(rows: AssetRow[], type: string | null, rackWord: string): RackGroup[] {
  if (type === null) return [];
  const byRack = new Map<string, RackGroup>();
  for (const r of rows) {
    if (typeKeyOf(r) !== type) continue;
    const k = rackKey(r.a.rack);
    let g = byRack.get(k);
    if (!g) {
      g = { key: k, title: k ? (rackWord + ' ' + normRack(r.a.rack)).trim() : NO_RACK, rows: [], held: 0 };
      byRack.set(k, g);
    }
    g.rows.push(r);
    const h = r.a.holder?.k;
    if (h === 'person' || h === 'cadre') g.held++;
  }
  const out = [...byRack.values()];
  for (const g of out) g.rows.sort(bySeatThenNo);
  return out.sort(
    (a, b) => (a.key === NO_RACK_KEY ? 1 : 0) - (b.key === NO_RACK_KEY ? 1 : 0) || collator.compare(a.key, b.key),
  );
}

/** «ΟΠΛΟΒΑΣΤΟ Ε · 40 θέσεις · 38 χρεωμένα». A rack has no stored size: the seats are the weapons of the type in it. */
export function groupNote(g: Pick<RackGroup, 'rows' | 'held'>, noRack: boolean): string {
  const n = g.rows.length;
  const seats = noRack ? n + (n === 1 ? ' όπλο' : ' όπλα') : n + (n === 1 ? ' θέση' : ' θέσεις');
  return seats + ' · ' + g.held + ' χρεωμένα';
}

/** The seat as the row shows it: «Ε 12», or «—». */
export const seatOf = (r: AssetRow): string => seatTxt(r.a.rack, r.a.wpos) || '—';

/** The rows in the order they are drawn: only the rows of the open groups, no more than `limit` of each. */
export function drawnRows(
  groups: RackGroup[],
  isOpen: (g: RackGroup) => boolean,
  limit: (g: RackGroup) => number,
): AssetRow[] {
  return groups.flatMap((g) => (isOpen(g) ? g.rows.slice(0, limit(g)) : []));
}
