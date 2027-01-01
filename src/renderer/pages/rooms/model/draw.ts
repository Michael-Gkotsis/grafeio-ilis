// The pure changes of the drawing mode that the drawing tool does not know: a new room, the kind of a bed or a
// φοριαμός, the numbers and states of its places, and the start values of «Έτοιμη διάταξη».
//
// Purpose: functions that return a new `RoomPlan` (the input is never changed).
// Does NOT: move pieces (core/plan/edit.ts), draw, or save.
// Owner layer: renderer/pages/rooms (pure). Covering test: test/rooms-view.test.ts.
import { handleRoomPlan } from '../../../../core/commands/handlers/roomPlans';
import { noBedList } from '../../../../core/rooms/coverage';
import type { WhoRef } from '../../../../core/model/roomPlan';
import { layoutItems, type LayoutWant } from '../../../../core/rooms/layouts';
import { numbered } from '../../../../core/rooms/numbers';
import { isBed, isLock, lockDoors, newSlots, ROOM_PIECES } from '../../../../core/rooms/pieces';
import type { RoomItem, RoomPlan, RoomSlot } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { clampIn, inside, isWall, overlaps, rectOf } from '../../../../core/plan/geometry';
import type { MakeItem } from '../../../../core/plan/edit';
import { upperKey } from '../../../../core/lib/text';

/** The size of a new room (cm). */
export const NEW_ROOM = { w: 860, h: 610 };
const DOOR_W = 100;

/** The start of a room with no drawing: 8,60 x 6,10 μ with a door in the bottom wall. */
export function newRoomPlan(room: number, newId: () => string): RoomPlan {
  const { w, h } = NEW_ROOM;
  const door: RoomItem = { id: newId(), k: 'door', x: (w - DOOR_W) / 2, y: h - 10, w: DOOR_W, h: 10, r: 180 };
  return { id: newId(), kind: 's', room, name: '', w, h, items: [door] };
}

/**
 * A new piece, or a copy of one: a new id, no number (`withNumbers` gives the next free one), empty places and, for a
 * bed or a φοριαμός, no label.
 */
export const makeItem =
  (newId: () => string): MakeItem<RoomItem> =>
  (item) => {
    const { no: _no, slots: _slots, ...rest } = item;
    if (!isBed(item.k) && !isLock(item.k)) return { ...rest, id: newId() };
    const { label: _label, ...bare } = rest;
    return { ...bare, id: newId(), slots: newSlots(item.k) };
  };

/** The plan with a number on every bed and door that has none. */
export const withNumbers = (plan: RoomPlan): RoomPlan => ({ ...plan, items: numbered(plan.items) });

const patch = (plan: RoomPlan, id: string, change: (it: RoomItem) => RoomItem): RoomPlan => ({
  ...plan,
  items: plan.items.map((it) => (it.id === id ? change(it) : it)),
});

const patchSlot = (plan: RoomPlan, id: string, i: number, change: (s: RoomSlot) => RoomSlot): RoomPlan =>
  patch(plan, id, (it) => ({ ...it, slots: (it.slots ?? newSlots(it.k)).map((s, n) => (n === i ? change(s) : s)) }));

/** The number of a bed. */
export const setBedNo = (plan: RoomPlan, id: string, no: string): RoomPlan => patch(plan, id, (it) => ({ ...it, no }));

/** The number of door `i` of a φοριαμός. */
export const setLockNo = (plan: RoomPlan, id: string, i: number, no: string): RoomPlan =>
  patchSlot(plan, id, i, (s) => ({ ...s, no }));

/** Fine (undefined), broken or kept. */
export const setSlotState = (plan: RoomPlan, id: string, i: number, st: RoomSlot['st']): RoomPlan =>
  patchSlot(plan, id, i, (s) => {
    const { st: _st, txt, ...rest } = s;
    return { ...rest, ...(st && { st }), ...(st === 'hold' && txt && { txt }) };
  });

// A φοριαμός with another count of doors keeps the width of one door.
function resized(item: RoomItem, k: string): RoomItem {
  if (isBed(k)) return item;
  const across = (item.r ?? 0) % 180 === 0;
  const length = Math.round(((across ? item.w : item.h) / lockDoors(item.k)) * lockDoors(k));
  return across ? { ...item, w: length } : { ...item, h: length };
}

/** The other kinds of the same sort («Είδος»): the beds of a bed, the φοριαμοί of a φοριαμός. */
export const kindsOf = (k: string): { k: string; name: string }[] =>
  ROOM_PIECES.filter((d) => (isBed(k) ? isBed(d.k) : isLock(k) && isLock(d.k)));

/**
 * The piece as another kind of the same sort, in its place. Places and numbers that stay keep theirs; new doors get the
 * next free numbers. A Greek reason when the new size does not fit.
 */
export function changeKind(plan: RoomPlan, id: string, k: string): RoomPlan | string {
  const old = plan.items.find((i) => i.id === id);
  if (!old || old.k === k) return plan;
  const fresh = newSlots(k);
  const slots = fresh.map((s, i) => old.slots?.[i] ?? s);
  const next = clampIn(plan, { ...resized(old, k), k, slots });
  const taken = plan.items.some((o) => o.id !== id && !isWall(ROOM_PIECES, o.k) && overlaps(rectOf(o), rectOf(next)));
  if (taken || !inside(plan, next)) return 'Δεν χωράει εδώ.';
  return withNumbers(patch(plan, id, () => next));
}

/** The pieces that share a number with another one, so the drawing shows them red. */
export function clashIds(items: RoomItem[]): string[] {
  const clashes = (list: { id: string; no: string }[]): string[] => {
    const count = new Map<string, number>();
    for (const { no } of list) count.set(no, (count.get(no) ?? 0) + 1);
    return list.filter((x) => x.no && count.get(x.no)! > 1).map((x) => x.id);
  };
  const key = (no: string | undefined) => upperKey(String(no ?? '').trim());
  const beds = items.flatMap((it) => (isBed(it.k) ? [{ id: it.id, no: key(it.no) }] : []));
  const locks = items.flatMap((it) =>
    isLock(it.k) ? (it.slots ?? []).map((s) => ({ id: it.id, no: key(s.no) })) : [],
  );
  return [...new Set([...clashes(beds), ...clashes(locks)])];
}

/** The start of a new θάλαμος of στελέχη: the same size and door, and a name. */
export function newCadrePlan(name: string, newId: () => string): RoomPlan {
  const { room: _room, ...plan } = newRoomPlan(0, newId);
  return { ...plan, kind: 'c', name };
}

/**
 * The start values of «Έτοιμη διάταξη»: beds for the soldiers of the room and one φοριαμός each.
 * @param room - null = a θάλαμος of στελέχη: for those who live in
 */
export function wantFor(s: Pick<AppState, 'people' | 'cadreList'>, room: number | null): LayoutWant {
  const n =
    room === null
      ? s.cadreList.filter((c) => c.active && c.livesIn).length
      : s.people.filter((p) => p.active && p.room === room).length;
  const none = room === null ? { bunks: 4, lockers: 8 } : { bunks: 10, lockers: 16 };
  return { ...(n ? { bunks: Math.ceil(n / 2), lockers: n } : none), singles: 0, gap: 30 };
}

/** The drawing with the pieces of a ready layout in place of its own. */
export const withLayout = (
  plan: RoomPlan,
  id: Parameters<typeof layoutItems>[0],
  want: LayoutWant,
  newId: () => string,
): RoomPlan => ({ ...plan, items: layoutItems(id, plan, want, newId) });

/**
 * Who has a bed today and would have none after «Αποθήκευση» of this draft: a piece deleted or changed, a ready layout,
 * fewer levels. It asks the handler of the save itself, so the two never differ; a draft it refuses loses nobody.
 */
export function lostBeds(s: AppState, draft: RoomPlan): WhoRef[] {
  let next: AppState;
  try {
    next = handleRoomPlan(s, { t: 'saveRoomPlan', plan: draft }, { today: '', newId: () => '' }).state;
  } catch {
    return [];
  }
  const before = new Set(noBedList(s));
  return noBedList(next).filter((who) => !before.has(who));
}
