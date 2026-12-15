// Room chips of the person picker: «+ Όλος ο Θ9 (18)» adds the whole room at once.
// Purpose: `roomChips` lists the rooms that match a query like «θ9» with the people each chip would add.
// Does NOT: add anyone (the picker does), search names (search.ts does), or know React.
// Owner layer: renderer/entities/person. Why: P-120 (a): 30 men of one declaration took about 60 presses, 18 of them
//   «Θ9» + Enter one by one. Pure, so a test can read it without a store.
// Covering test: test/pr26-declare-many.test.ts.
import { ownRoomName, roomName, roomsOn, type Person, type RoomsIn } from '../../../../shared/domain';
import { normGreek } from '../../../../shared/text';

/** One room chip: the room number, who it would add, and how many of them (`ids.length`). */
export interface RoomChip {
  room: number;
  /** «Θ9», or the own name of the room (PR 2.29). */
  label: string;
  /** Soldiers of the room that are in the strength, not chosen yet and not blocked by `unavailable`. */
  ids: number[];
}

/**
 * The room chips for what the user typed.
 * A query counts only when it is «θ» with optional digits («θ», «Θ9», «θ 9»): the rooms whose number starts with those
 * digits come back in number order. A room with nobody to add is left out. Cadre members are never part of a room chip.
 * @param people - the people of the picker
 * @param q - the typed text, any case
 * @param chosen - ids already chosen
 * @param unavailable - the picker's reason check; a blocked man is not added by a room chip
 * @param st - the settings (PR 2.29): no chips with 0 rooms; a text that is inside an own room name finds that room
 */
export function roomChips(
  people: Person[],
  q: string,
  chosen: number[],
  unavailable?: (p: Person) => string | null | undefined,
  st?: RoomsIn,
): RoomChip[] {
  if (st && !roomsOn(st)) return [];
  const m = /^\s*[θΘ]\s*(\d*)\s*$/.exec(q);
  const word = normGreek(q.trim());
  if (!m && !(st && word.length > 1)) return [];
  const have = new Set(chosen);
  const byRoom = new Map<number, number[]>();
  for (const p of people) {
    if (!p.active || p.cid || p.room == null || have.has(p.id) || unavailable?.(p)) continue;
    const own = ownRoomName(st, p.room);
    const hit = m ? String(p.room).startsWith(m[1]) : !!own && normGreek(own).includes(word);
    if (!hit) continue;
    byRoom.set(p.room, [...(byRoom.get(p.room) ?? []), p.id]);
  }
  return [...byRoom.entries()].sort((a, b) => a[0] - b[0]).map(([room, ids]) => ({ room, label: roomName(st, room), ids }));
}
