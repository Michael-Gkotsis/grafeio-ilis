// The ready layouts of a θάλαμος («Έτοιμη διάταξη»).
//
// Purpose: `LAYOUTS` (the 6 choices), `layoutWant` (what a choice tries to place), `layoutItems` (the pieces: a door at
//   the bottom wall, a window on each side wall, as many beds and φοριαμοί as fit, numbered) and `layoutFit` (counts).
// Does NOT: keep old pieces or people, or promise that all that was asked fits.
// Owner layer: core/rooms (pure: no fs, no Electron, no React). All lengths are whole cm.
// Why: each bed and φοριαμός goes to the first free place of a list of places, so nothing leaves the room, covers
//   another piece or stands in front of the door, whatever the size of the room.
// Covering test: test/room-layouts.test.ts.
import type { RoomItem } from '../model/roomPlan';
import { renumber } from './numbers';
import { bedLevels, isBed, lockDoors, newSlots, ROOM_PIECES } from './pieces';

/** The ids of the ready layouts. */
export type LayoutId = 'bunks2' | 'singles2' | 'mixed' | 'bunkLock' | 'center' | 'empty';

/** The choices of «Έτοιμη διάταξη», in the order of the screen. */
export const LAYOUTS: { id: LayoutId; name: string }[] = [
  { id: 'bunks2', name: 'Κουκέτες σε 2 σειρές' },
  { id: 'singles2', name: 'Μονά σε 2 σειρές' },
  { id: 'mixed', name: 'Μία σειρά κουκέτες, μία μονά' },
  { id: 'bunkLock', name: 'Κουκέτες, φοριαμός δίπλα' },
  { id: 'center', name: 'Κουκέτες στο κέντρο' },
  { id: 'empty', name: 'Άδειος θάλαμος' },
];

/** What the user asks for: pieces of each kind, and the free cm between two beds. */
export interface LayoutWant {
  bunks: number;
  singles: number;
  lockers: number;
  gap: number;
}
type Counts = Pick<LayoutWant, 'bunks' | 'singles' | 'lockers'>;

const BED = { w: 200, h: 90 };
const LOCK = 50;
const DOOR = 100;
const WIN = 120;
/** Free cm between a piece and the wall (the windows take these). */
const M = 10;

interface Spot {
  x: number;
  y: number;
  r?: 180;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Room {
  w: number;
  h: number;
}

const whole = (n: number): number => Math.max(0, Math.floor(n) || 0);
const round10 = (n: number): number => Math.round(n / 10) * 10;
const hit = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * What a layout tries to place. «Μονά σε 2 σειρές» makes every bed single. «Μία σειρά κουκέτες, μία μονά» halves them
 * when only one kind was asked. «Άδειος θάλαμος» places nothing.
 */
export function layoutWant(id: LayoutId, want: LayoutWant): Counts {
  const bunks = whole(want.bunks);
  const singles = whole(want.singles);
  const lockers = whole(want.lockers);
  const n = bunks + singles;
  if (id === 'empty') return { bunks: 0, singles: 0, lockers: 0 };
  if (id === 'singles2') return { bunks: 0, singles: n, lockers };
  if (id === 'mixed' && !(bunks && singles)) return { bunks: Math.ceil(n / 2), singles: Math.floor(n / 2), lockers };
  return { bunks, singles, lockers };
}

/** The places from the top down, `pitch` apart, that stay inside the room. */
function column(x: number, h: number, size: number, pitch: number, r?: 180): Spot[] {
  const count = Math.max(0, Math.floor((h - 2 * M - size) / pitch) + 1);
  return Array.from({ length: count }, (_, i) => ({ x, y: M + i * pitch, ...(r && { r }) }));
}

/** Two columns as one list: half of `n` down the first, the rest down the second, then the places left over. */
function balanced(a: Spot[], b: Spot[], n: number): Spot[] {
  const first = Math.min(a.length, Math.max(Math.ceil(n / 2), n - b.length));
  return [...a.slice(0, first), ...b.slice(0, n - first), ...a.slice(first), ...b.slice(n - first)];
}

/** Where the door goes on the bottom wall: a part of the wall the layout leaves free when the room is wide enough. */
function doorX(id: LayoutId, w: number): number {
  const mid = round10((w - DOOR) / 2);
  const inAisle = Math.min(round10(w / 2 + 90), w - M - BED.w - DOOR);
  const x = id === 'center' ? w - 200 : id === 'bunkLock' || id === 'empty' || inAisle < w / 2 + LOCK ? mid : inAisle;
  return Math.max(0, Math.min(w - DOOR, x));
}

/** The places of the beds of a layout, for `n` beds. */
function bedSpots(id: LayoutId, room: Room, gap: number, n: number): { left: Spot[]; right: Spot[]; all: Spot[] } {
  const { w, h } = room;
  const pitch = BED.h + (id === 'bunkLock' ? Math.max(LOCK, gap) : gap);
  const mid = round10(w / 2);
  const leftX = id === 'center' ? mid - BED.w - 5 : M;
  const rightX = id === 'center' ? mid + 5 : w - M - BED.w;
  const size = id === 'bunkLock' ? BED.h + LOCK : BED.h;
  // in the middle the two heads meet, so the left column is the turned one
  const left = column(leftX, h, size, pitch, id === 'center' ? 180 : undefined);
  const right = column(rightX, h, size, pitch, id === 'center' ? undefined : 180);
  const single = id === 'center' ? column(round10((w - BED.w) / 2), h, size, pitch) : [];
  return { left, right, all: [...balanced(left, right, n), ...single] };
}

/** The places of the φοριαμοί of a layout, the preferred ones first. */
function lockSpots(id: LayoutId, room: Room, beds: RoomItem[], n: number): Spot[] {
  const { w, h } = room;
  const down = (x: number) => column(x, h, LOCK, LOCK);
  const mid = round10(w / 2);
  const middle = [...balanced(down(mid - LOCK), down(mid), n), ...down(mid - LOCK / 2)];
  if (id === 'center')
    return [...balanced(down(M), down(w - M - LOCK), n), ...down(M + LOCK), ...down(w - M - 2 * LOCK)];
  if (id !== 'bunkLock') return middle;
  const beside = beds.flatMap((b) => {
    const x = b.r === 180 ? b.x + b.w - LOCK : b.x;
    const inner = b.r === 180 ? x - LOCK : x + LOCK;
    return [
      { x, y: b.y + b.h },
      { x: inner, y: b.y + b.h },
    ];
  });
  return [...beside, ...middle];
}

/** Puts up to `n` pieces of kind `k` on the first free places. Returns how many went in. */
function place(items: RoomItem[], taken: Box[], room: Room, k: string, spots: Spot[], n: number, newId: () => string) {
  const def = ROOM_PIECES.find((p) => p.k === k)!;
  let done = 0;
  for (const s of spots) {
    if (done >= n) break;
    const box = { x: s.x, y: s.y, w: def.w, h: def.h };
    const inside = box.x >= 0 && box.y >= 0 && box.x + box.w <= room.w && box.y + box.h <= room.h;
    if (!inside || taken.some((t) => hit(t, box))) continue;
    taken.push(box);
    items.push({ id: newId(), k, ...box, ...(s.r && { r: s.r }), slots: newSlots(k) });
    done++;
  }
  return done;
}

/** The door and the two windows of every layout. */
function walls(id: LayoutId, room: Room, newId: () => string): RoomItem[] {
  const y = Math.max(0, Math.min(120, room.h - WIN));
  return [
    { id: newId(), k: 'door', x: doorX(id, room.w), y: room.h - M, w: DOOR, h: M, r: 180 },
    { id: newId(), k: 'win', x: 0, y, w: M, h: WIN, r: 270 },
    { id: newId(), k: 'win', x: room.w - M, y, w: M, h: WIN, r: 90 },
  ];
}

/**
 * The pieces of a ready layout in a room of `room.w` x `room.h` cm. Places what fits, never outside the room, never one
 * over another and never in the 100 x 100 cm in front of the door. Beds and φοριαμοί are numbered in reading order.
 */
export function layoutItems(id: LayoutId, room: Room, want: LayoutWant, newId: () => string): RoomItem[] {
  const items = walls(id, room, newId);
  if (id === 'empty') return items;
  const need = layoutWant(id, want);
  const front = { x: items[0].x, y: room.h - DOOR, w: DOOR, h: DOOR };
  const taken: Box[] = [front];
  const n = need.bunks + need.singles;
  const spots = bedSpots(id, room, whole(want.gap), n);
  const put = (k: string, at: Spot[], count: number) => place(items, taken, room, k, at, count, newId);
  // «mixed» keeps each kind on its own side first; what is over goes to any free place
  const mixed = id === 'mixed';
  const bunks = put('bed2', mixed ? spots.left : spots.all, need.bunks);
  const singles = put('bed1', mixed ? spots.right : spots.all, need.singles);
  if (mixed) {
    put('bed2', spots.all, need.bunks - bunks);
    put('bed1', spots.all, need.singles - singles);
  }
  const beds = items.filter((it) => isBed(it.k));
  put('lock1', lockSpots(id, room, beds, need.lockers), need.lockers);
  return renumber(items);
}

/** What the pieces hold: bunks, single beds, doors of φοριαμοί and places to sleep. */
export function layoutFit(items: RoomItem[]): Counts & { beds: number } {
  return {
    bunks: items.filter((it) => bedLevels(it.k) > 1).length,
    singles: items.filter((it) => bedLevels(it.k) === 1).length,
    lockers: items.reduce((sum, it) => sum + lockDoors(it.k), 0),
    beds: items.reduce((sum, it) => sum + bedLevels(it.k), 0),
  };
}
