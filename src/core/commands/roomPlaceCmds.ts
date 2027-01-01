// The shapes of the commands that put people on beds and φοριαμοί, part of the `Command` union in types.ts.
//
// Purpose: `RoomPlaceCmd` = `giveBed`, `leaveBed`, `giveLocker`, `leaveLockers`, `setPlace`, `spreadPlaces`, `setLivesIn`.
// Does NOT: contain logic (handlers/roomPlaces.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/room-places.test.ts.
import type { WhoRef } from '../model/roomPlan';
import type { Give, PlaceRef } from '../rooms/places';

/**
 * `giveBed`: one person has one bed, so his old one gets free; a soldier also gets the room of the plan, a cadre member
 * is marked as living in the unit. A place with
 * somebody needs `mode`: 'swap' = the other takes the old bed of the new one, 'out' = the other stays without a bed.
 * `giveLocker`: `on` adds him to the door, else takes him off. `setPlace`: broken, kept for `txt`, or fine again (null).
 * `spreadPlaces`: a proposal of rooms/spread.ts in one undo. `setLivesIn`: the cadre who sleep in the unit.
 */
export type RoomPlaceCmd =
  | ({ t: 'giveBed'; who: WhoRef; mode?: 'swap' | 'out' } & PlaceRef)
  | { t: 'leaveBed'; who: WhoRef }
  | ({ t: 'giveLocker'; who: WhoRef; on: boolean } & PlaceRef)
  | { t: 'leaveLockers'; who: WhoRef }
  | ({ t: 'setPlace'; st: 'off' | 'hold' | null; txt?: string } & PlaceRef)
  | { t: 'spreadPlaces'; beds: Give[]; lockers: Give[] }
  | { t: 'setLivesIn'; cids: string[]; on: boolean };
