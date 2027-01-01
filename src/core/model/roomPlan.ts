// The stored shape of the κάτοψη of a θάλαμος (kv «roomPlans», types only).
//
// Purpose: `RoomPlan` = one θάλαμος of soldiers or στελέχη with its beds and φοριαμοί and who has each of them.
// Does NOT: contain logic (core/rooms) or read old data (`readRoomPlans` in core/rooms/readPlans.ts).
// Owner layer: core/model (pure).
// Why: one entry per θάλαμος, so a change journals ONE row and one undo puts back one θάλαμος.
// @decision Michael 1/1/2027: beds of 1, 2 or 3 levels; a φοριαμός has any number of people and a person any number of
//   φοριαμοί, also στελέχη in a θάλαμος of soldiers.
// Covering test: test/room-plans.test.ts.
import type { Plan, PlanItem } from '../plan/types';

/** A person of the plan: `p:<Person.id>` or `c:<Cadre.id>`. */
export type WhoRef = `p:${number}` | `c:${string}`;

/**
 * One place inside a piece: a level of a bed (the first = the top one) or one door of a φοριαμός (the first = at the start
 * of the piece). `who`: a bed level uses only the first one. `st`: 'off' = broken, 'hold' = kept for the person in `txt`;
 * missing = fine. `no` = the number of a φοριαμός («7»); the levels of a bed take theirs from the piece.
 */
export interface RoomSlot {
  no?: string;
  who?: WhoRef[];
  st?: 'off' | 'hold';
  txt?: string;
}

/** A piece of a θάλαμος. Only beds and φοριαμοί have `slots` (as many as levels / doors). */
export interface RoomItem extends PlanItem {
  slots?: RoomSlot[];
}

/**
 * One θάλαμος. `kind` 's' = soldiers: `room` is its number (`Person.room`, 1..`settings.rooms.n`) and `name` is '' (the name
 * comes from `roomLong`). 'c' = στελέχη: no `room`, `name` is what the user typed.
 */
export interface RoomPlan extends Plan<RoomItem> {
  kind: 's' | 'c';
  room?: number;
}
