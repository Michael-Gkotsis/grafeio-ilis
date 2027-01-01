// The pieces of a θάλαμος: the list the drawing tool offers, and what the app knows of beds and φοριαμοί.
//
// Purpose: `ROOM_PIECES` (the list, in the order of the screen), `bedLevels` / `lockDoors` / `isBed` / `isLock`,
//   `slotCode` («3Α», «Φ7») and `newSlots`.
// Does NOT: place pieces (layouts.ts), number them (numbers.ts) or draw.
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the drawing tool is shared with the weapon racks, so only this file says what a piece of a θάλαμος means.
// Covering test: test/room-plans.test.ts.
import type { RoomItem, RoomSlot } from '../model/roomPlan';
import type { PieceDef } from '../plan/types';

/** The pieces of a θάλαμος, sizes in cm with no turn. The ids are stored in the plans, so they never change. */
export const ROOM_PIECES: PieceDef[] = [
  { k: 'bed1', name: 'Μονό κρεβάτι', w: 200, h: 90 },
  { k: 'bed2', name: 'Κουκέτα (2)', w: 200, h: 90 },
  { k: 'bed3', name: 'Κουκέτα (3)', w: 200, h: 90 },
  { k: 'lock1', name: 'Φοριαμός (1)', w: 50, h: 50 },
  { k: 'lock2', name: 'Φοριαμός (2)', w: 100, h: 50 },
  { k: 'lock3', name: 'Φοριαμός (3)', w: 150, h: 50 },
  { k: 'door', name: 'Πόρτα', w: 100, h: 10, wall: true },
  { k: 'win', name: 'Παράθυρο', w: 120, h: 10, wall: true },
  { k: 'part', name: 'Τοίχος', w: 200, h: 10, part: true },
  { k: 'table', name: 'Τραπέζι', w: 120, h: 70 },
  { k: 'rack', name: 'Οπλοβαστός', w: 150, h: 30 },
  { k: 'col', name: 'Κολόνα', w: 40, h: 40 },
  { k: 'box', name: 'Κάτι άλλο…', w: 100, h: 50, named: true },
];

// Maps, not plain objects: a stored kind such as «constructor» must give 0.
const BEDS = new Map([
  ['bed1', 1],
  ['bed2', 2],
  ['bed3', 3],
]);
const LOCKS = new Map([
  ['lock1', 1],
  ['lock2', 2],
  ['lock3', 3],
]);
/** The letters of the levels, top first. A single bed has none. */
const LEVELS: Record<number, string[]> = { 2: ['Α', 'Κ'], 3: ['Α', 'Μ', 'Κ'] };

/** Levels of a bed piece (1..3), 0 for any other piece. */
export const bedLevels = (k: string): number => BEDS.get(k) ?? 0;
/** Doors of a φοριαμός piece (1..3), 0 for any other piece. */
export const lockDoors = (k: string): number => LOCKS.get(k) ?? 0;
/** True for a single bed or a bunk. */
export const isBed = (k: string): boolean => bedLevels(k) > 0;
/** True for a φοριαμός. */
export const isLock = (k: string): boolean => lockDoors(k) > 0;

/**
 * The code people read for place `i` of a piece: a level of a bed («3Α», «3Κ»; «10» for a single bed) or a door of a
 * φοριαμός («Φ7», its own number). '' for a piece with no places.
 */
export function slotCode(item: RoomItem, i: number): string {
  if (isLock(item.k)) return 'Φ' + (item.slots?.[i]?.no ?? '');
  const levels = bedLevels(item.k);
  return levels ? (item.no ?? '') + (LEVELS[levels]?.[i] ?? '') : '';
}

/** The empty places of a new piece of kind `k` (none for a piece that is no bed and no φοριαμός). */
export const newSlots = (k: string): RoomSlot[] =>
  Array.from({ length: bedLevels(k) || lockDoors(k) }, (): RoomSlot => ({}));
