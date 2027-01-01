// The shapes of the commands of the κατόψεις of the θάλαμοι, part of the `Command` union in types.ts.
//
// Purpose: `RoomPlanCmd` = `saveRoomPlan`, `deleteRoomPlan` and `copyRoomPlan`.
// Does NOT: contain logic (handlers/roomPlans.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/room-plans.test.ts.
import type { RoomPlan } from '../model/roomPlan';

/**
 * `saveRoomPlan`: add or replace a κάτοψη by id. The `who` of the command is ignored: the people of a place come from
 * the stored plan (by piece id and place), so a drawing made earlier never writes old names over newer ones.
 * `deleteRoomPlan`: take it out. `copyRoomPlan`: the drawing of `id` (of soldiers or στελέχη), with no names, to these
 * soldiers' rooms (a room that has a κάτοψη is replaced) and into these plans of στελέχη (`into`: they keep their id and
 * name).
 */
export type RoomPlanCmd =
  | { t: 'saveRoomPlan'; plan: RoomPlan }
  | { t: 'deleteRoomPlan'; id: string }
  | { t: 'copyRoomPlan'; id: string; rooms: number[]; into?: string[] };
