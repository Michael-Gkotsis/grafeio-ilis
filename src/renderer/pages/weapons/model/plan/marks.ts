// Which places the search and the filters point at, and which can be ticked.
//
// Purpose: `markOf` = the test of the marked places (null = nothing to mark); `tickable` = the seat id a press on a
//   place ticks.
// Does NOT: draw or keep state.
// Owner layer: renderer/pages/weapons. Why: a filter of the list speaks of soldiers; the plan also has στελέχη and
//   weapons of nobody, which only the search and «Εκτός» can speak of.
// Covering test: test/weapon-plan-screen.test.ts.
import type { WeaponSlot } from '../../../../../core/armory/places';
import type { Person } from '../../../../../core/model/person';
import type { WeaponInfo } from '../../../../../core/weapons/weaponInfo';
import { canOut } from '../../../../../core/weapons/weaponPick';
import { seatTxt, weaponKey } from '../../../../../core/weapons/weaponKeys';
import { normGreek } from '../../../../../core/lib/text';

/** What the marks depend on. `rows` = the people of the filtered list. */
export interface MarkInput {
  filter: string;
  reason: string;
  query: string;
  rows: ReadonlySet<number>;
  free: boolean;
}

// the filters that say something about a place
const MARKING = new Set(['out', 'away', 'dup', 'unarmed', 'return']);

/** The marked places, or null when the search and the filters say nothing about places. */
export function markOf(m: MarkInput): ((slot: WeaponSlot, letter: string) => boolean) | null {
  if (m.free) return (slot) => slot.state === 'free';
  const q = normGreek(m.query.trim());
  if (!q && !m.reason && !MARKING.has(m.filter)) return null;
  return (slot, letter) => {
    const w = slot.w;
    if (!w) return false;
    const pid = w.holder?.cid ? undefined : w.holder?.pid;
    if (pid !== undefined) return m.rows.has(pid);
    // a στέλεχος or nobody: the search and «Εκτός» only
    if (m.reason || (m.filter !== 'all' && m.filter !== 'out')) return false;
    if (m.filter === 'out' && slot.state !== 'out') return false;
    const text = [w.holder?.name ?? '', w.weapon, seatTxt(letter, slot.no), seatTxt(letter, slot.no).replace(' ', '')];
    return !q || text.some((t) => normGreek(t).includes(q));
  };
}

/**
 * The seat id that a press on the place ticks: its holder, when this is his main weapon and it can go out, or is out by
 * a move (for «Είσοδος»). null = the press says why instead.
 */
export function tickable(slot: WeaponSlot, pm: ReadonlyMap<number, Person>, info: WeaponInfo): number | null {
  const pid = slot.w?.holder?.pid;
  if (pid === undefined || slot.w?.other) return null;
  const p = pm.get(pid);
  if (!p || weaponKey(p.weapon) !== weaponKey(slot.w!.weapon)) return null;
  return canOut(p, info) || info.moves.has(pid) ? pid : null;
}
