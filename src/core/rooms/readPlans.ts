// The reader of the stored κατόψεις (kv «roomPlans»).
//
// Purpose: `readRoomPlans`: never throws; drops junk and repeats, clamps sizes, gives a known piece the right number of
//   places and cleans who is on them.
// Does NOT: judge the numbers (numbers.ts), move a piece into the room or check who is still in strength (valid.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the data is additive, so a newer version may have written pieces and fields this one does not know: they are kept.
// Covering test: test/room-plans.test.ts.
import type { RoomItem, RoomPlan, RoomSlot, WhoRef } from '../model/roomPlan';
import { bedLevels, isBed, isLock, lockDoors, ROOM_PIECES } from './pieces';

/** The limits of a θάλαμος: a side in cm and the number of pieces. */
export const ROOM_LIMITS = { min: 150, max: 3000, items: 200 } as const;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(n)));
const isWho = (x: unknown): x is WhoRef => typeof x === 'string' && /^(p:[1-9]\d*|c:.+)$/.test(x);
const KNOWN = new Set(ROOM_PIECES.map((p) => p.k));

/** One place: unknown fields stay; `who` only valid refs with no repeats, at most one on a level of a bed. */
function readSlot(raw: unknown, bed: boolean): RoomSlot {
  if (!isObj(raw)) return {};
  const { no, who, st, txt, ...rest } = raw;
  const refs = [...new Set((Array.isArray(who) ? who : []).filter(isWho))].slice(0, bed ? 1 : undefined);
  return {
    ...rest,
    ...(typeof no === 'string' && no.trim() && { no: no.trim() }),
    ...(refs.length && { who: refs }),
    ...((st === 'off' || st === 'hold') && { st }),
    ...(typeof txt === 'string' && txt && { txt }),
  };
}

/** One piece, or null when it has no id, kind or size. The places of an unknown kind stay as they came. */
function readItem(raw: unknown): RoomItem | null {
  if (!isObj(raw)) return null;
  const { id, k, x, y, w, h, r, no, label, slots, ...rest } = raw;
  if (typeof id !== 'string' || !id || typeof k !== 'string' || !k) return null;
  if (!isNum(x) || !isNum(y) || !isNum(w) || !isNum(h)) return null;
  const places = bedLevels(k) || lockDoors(k);
  const old: unknown[] = Array.isArray(slots) ? slots : [];
  return {
    ...rest,
    id,
    k,
    x: clamp(x, 0, ROOM_LIMITS.max),
    y: clamp(y, 0, ROOM_LIMITS.max),
    w: clamp(w, 1, ROOM_LIMITS.max),
    h: clamp(h, 1, ROOM_LIMITS.max),
    ...((r === 90 || r === 180 || r === 270) && { r }),
    ...(typeof no === 'string' && no.trim() && { no: no.trim() }),
    ...(typeof label === 'string' && label && { label }),
    ...((isBed(k) || isLock(k)) && { slots: Array.from({ length: places }, (_, i) => readSlot(old[i], isBed(k))) }),
    ...(!KNOWN.has(k) && slots !== undefined && { slots: slots as RoomSlot[] }),
  };
}

/** One θάλαμος, or null when it has no id, kind, size or (soldiers) room number. */
function readPlan(raw: unknown): RoomPlan | null {
  if (!isObj(raw)) return null;
  const { id, kind, room, name, w, h, items, ...rest } = raw;
  if (typeof id !== 'string' || !id || (kind !== 's' && kind !== 'c') || !isNum(w) || !isNum(h)) return null;
  if (kind === 's' && !(isNum(room) && Number.isInteger(room) && room >= 1)) return null;
  const seen = new Set<string>();
  const list = (Array.isArray(items) ? items : []).flatMap((x) => {
    const it = readItem(x);
    if (!it || seen.has(it.id)) return [];
    seen.add(it.id);
    return [it];
  });
  return {
    ...rest,
    id,
    kind,
    ...(kind === 's' && { room: room as number }),
    name: kind === 'c' && typeof name === 'string' ? name.trim() : '',
    w: clamp(w, ROOM_LIMITS.min, ROOM_LIMITS.max),
    h: clamp(h, ROOM_LIMITS.min, ROOM_LIMITS.max),
    items: list.slice(0, ROOM_LIMITS.items),
  };
}

/**
 * The κατόψεις of the stored value: never throws. A repeated id and a second soldiers' plan of the same room are
 * dropped (the first stays).
 */
export function readRoomPlans(x: unknown): RoomPlan[] {
  if (!Array.isArray(x)) return [];
  const ids = new Set<string>();
  const rooms = new Set<number>();
  return x.flatMap((raw) => {
    const p = readPlan(raw);
    if (!p || ids.has(p.id) || (p.room !== undefined && rooms.has(p.room))) return [];
    ids.add(p.id);
    if (p.room !== undefined) rooms.add(p.room);
    return [p];
  });
}
