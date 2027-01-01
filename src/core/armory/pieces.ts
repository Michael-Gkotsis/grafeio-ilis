// The pieces of a weapons room: the list the drawing tool offers, and which of them hold weapons.
//
// Purpose: `WEAPON_PIECES` (in the order of the screen), `isRack`, `rackDefaults`, `placeNumbers`.
// Does NOT: match weapons to places (places.ts) or draw.
// Owner layer: core/armory (pure: no fs, no Electron, no React).
// Why: the drawing tool is shared with the θαλάμους, so only this file says what a piece of a weapons room means.
// Covering test: test/weapon-plan.test.ts.
import type { RackItem } from '../model/weaponPlan';
import type { PieceDef } from '../plan/types';
import { rackKey } from '../weapons/weaponKeys';

/** The pieces, sizes in cm with no turn. The ids are stored in the plans, so they never change. */
export const WEAPON_PIECES: PieceDef[] = [
  { k: 'stand', name: 'Οπλοβαστός', w: 250, h: 45 },
  { k: 'stand2', name: 'Διπλός οπλοβαστός', w: 250, h: 90 },
  { k: 'mg', name: 'Βάση πολυβόλων', w: 200, h: 60 },
  { k: 'pistol', name: 'Ντουλάπι πιστολίων', w: 150, h: 50 },
  { k: 'shelf', name: 'Ράφι', w: 150, h: 40 },
  { k: 'crate', name: 'Κιβώτιο', w: 100, h: 50 },
  { k: 'cage', name: 'Κλουβί', w: 300, h: 300, area: true },
  { k: 'part', name: 'Τοίχος', w: 200, h: 10, part: true },
  { k: 'door', name: 'Πόρτα', w: 100, h: 10, wall: true },
  { k: 'win', name: 'Παράθυρο', w: 120, h: 10, wall: true },
  { k: 'bench', name: 'Πάγκος', w: 200, h: 70 },
  { k: 'box', name: 'Κάτι άλλο…', w: 100, h: 60, named: true },
];

// Maps, not plain objects: a stored kind such as «constructor» must give undefined.
const RACKS = new Map<string, { sides: 1 | 2; per: number }>([
  ['stand', { sides: 1, per: 30 }],
  ['stand2', { sides: 2, per: 30 }],
  ['mg', { sides: 1, per: 10 }],
  ['pistol', { sides: 2, per: 10 }],
  ['shelf', { sides: 1, per: 10 }],
  ['crate', { sides: 1, per: 10 }],
]);

/** True for a piece that holds weapons. */
export const isRack = (k: string): boolean => RACKS.has(k);

/** The places a new piece of kind `k` starts with; undefined for a piece with no places. */
export const rackDefaults = (k: string): { sides: 1 | 2; per: number } | undefined => RACKS.get(k);

/** The place numbers of a rack piece, side by side: none for a piece with no places. */
export function placeNumbers(item: RackItem): number[][] {
  const base = rackDefaults(item.k);
  if (!base) return [];
  const per = item.per ?? base.per;
  const from = item.from ?? 1;
  return Array.from({ length: item.sides ?? base.sides }, (_, side) =>
    Array.from({ length: per }, (__, i) => from + side * per + i),
  );
}

/** The count of places of a piece (0 for a piece with no places). */
export const placeCount = (item: RackItem): number => placeNumbers(item).reduce((n, side) => n + side.length, 0);

/**
 * What is wrong with the places of these pieces (of all rooms together), or null: a rack with no letter, or a place
 * (letter and number) that two pieces hold.
 */
export function placeProblem(items: RackItem[]): string | null {
  const taken = new Set<string>();
  for (const item of items.filter((i) => isRack(i.k))) {
    if (!rackKey(item.rack)) return 'Κάθε οπλοβαστός θέλει γράμμα.';
    for (const no of placeNumbers(item).flat()) {
      const key = rackKey(item.rack) + '|' + no;
      if (taken.has(key)) return `Η θέση ${item.rack} ${no} υπάρχει σε δύο οπλοβαστούς.`;
      taken.add(key);
    }
  }
  return null;
}
