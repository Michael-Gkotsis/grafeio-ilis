// A first drawing of the weapons room, made from the racks the weapons already say.
//
// Purpose: `starterPlan` = one rack for each letter (places up to the highest number, rounded up to 5), in rows, with a
//   door. `freeLetter` = the next letter no rack has.
// Does NOT: save anything (the screen opens it as an unsaved draft).
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: @decision Michael 2027: the user can start from the racks he has instead of from an empty room.
// Covering test: test/weapon-plan.test.ts.
import type { RackItem, WeaponPlan } from '../model/weaponPlan';
import { normRack, rackKey } from '../weapons/weaponKeys';
import { WEAPON_LIMITS } from './readPlans';

/** The rack letters in the order they are given to new racks. */
const LETTERS = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'.split('');
const WIDTH = 1000;
/** Only for very many racks: the widest room there can be. */
const WIDE = WEAPON_LIMITS.max;
const GAP = 120;
const EDGE = 60;

/** What the start needs of a weapon: its rack and place. */
export type Seat = { rack: string; wpos: string };

/** The first letter that no rack has; two letters («ΑΑ») after Ω. */
export function freeLetter(used: readonly string[]): string {
  const has = new Set(used.map(rackKey));
  const all = [...LETTERS, ...LETTERS.flatMap((a) => LETTERS.map((b) => a + b))];
  return all.find((l) => !has.has(rackKey(l))) ?? '';
}

/**
 * The rack and the number of a weapon. «Ε21» with no «Θέση» is rack Ε, number 21: older files wrote both in one box, and
 * a rack for each of them would fill the room with empty racks.
 */
function letterOf(w: Seat): [string, string] {
  const both = w.wpos.trim() ? null : /^(\p{L}{1,3})[\s.\-/]*(\d{1,3})$/u.exec(normRack(w.rack));
  return both ? [both[1]!, both[2]!] : [w.rack, w.wpos.trim()];
}

/** Letter → highest place number of the weapons (0 when no number is written). */
function highest(weapons: Seat[]): [string, number][] {
  const m = new Map<string, [string, number]>();
  for (const w of weapons) {
    const [rack, pos] = letterOf(w);
    const k = rackKey(rack);
    if (!k) continue;
    const n = /^\d{1,3}$/.test(pos) ? +pos : 0;
    const old = m.get(k);
    m.set(k, [old?.[0] ?? normRack(rack), Math.max(old?.[1] ?? 0, n)]);
  }
  return [...m.values()].sort((a, b) => a[0].localeCompare(b[0], 'el'));
}

/** The rack for a letter whose highest number is `max`: a double one when a single side would be too long. */
function rackFor(letter: string, max: number, id: string): RackItem {
  const top = Math.max(5, Math.ceil((max || 10) / 5) * 5);
  const sides = top > 50 ? 2 : 1;
  const per = Math.min(WEAPON_LIMITS.per, sides === 2 ? Math.ceil(top / 10) * 5 : top);
  const w = Math.min(WIDTH - 2 * EDGE, Math.max(150, per * 10));
  const k = sides === 2 ? 'stand2' : 'stand';
  return { id, k, x: 0, y: 0, w, h: sides === 2 ? 90 : 45, rack: letter, sides, per, from: 1 };
}

/** The racks set in rows from the top left; returns them and the depth they need. */
function inRows(racks: RackItem[], width: number): { items: RackItem[]; depth: number } {
  let x = EDGE;
  let y = 0;
  let row = 0;
  const items = racks.map((r) => {
    if (x > EDGE && x + r.w > width - EDGE) {
      x = EDGE;
      y += row + GAP;
      row = 0;
    }
    const at = { ...r, x, y };
    x += r.w + EDGE;
    row = Math.max(row, r.h);
    return at;
  });
  return { items, depth: y + row };
}

/** A room with one rack for each rack letter of the weapons, and one door. */
export function starterPlan(weapons: Seat[], newId: () => string): WeaponPlan {
  const racks = highest(weapons).map(([l, max]) => rackFor(l, max, newId()));
  const narrow = inRows(racks, WIDTH);
  const width = narrow.depth + 2 * GAP > WEAPON_LIMITS.max ? WIDE : WIDTH;
  const { items, depth } = width === WIDTH ? narrow : inRows(racks, width);
  const h = Math.min(WEAPON_LIMITS.max, Math.max(500, depth + 2 * GAP));
  const door: RackItem = { id: newId(), k: 'door', x: width - 220, y: h - 10, w: 100, h: 10, r: 180 };
  return {
    id: newId(),
    name: 'Οπλαποθήκη',
    w: width,
    h,
    items: [...items.filter((i) => i.y + i.h <= h), door],
  };
}
