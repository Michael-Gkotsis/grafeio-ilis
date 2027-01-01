// «Νέα ΕΣΣΟ…»: the κατόψεις of the θάλαμοι stay, without the soldiers who go.
//
// Purpose: `keptRoomPlans` for the new state.
// Does NOT: move anybody, or remove a θάλαμος, a broken place or a kept one.
// Owner layer: core/esso (pure: no fs, no Electron, no React); imported by `esso.ts`.
// Why: the numbers of new soldiers may be the numbers of men who went, so their refs must not stay.
// Covering test: test/room-plans-esso.test.ts.
import type { RoomPlan, RoomSlot, WhoRef } from '../model/roomPlan';
import type { AppState } from '../model/state';

/** The place with the cadre and the soldiers who stay. */
function keptSlot(slot: RoomSlot, stay: (ref: WhoRef) => boolean): RoomSlot {
  const { who, ...rest } = slot;
  const left = who?.filter(stay);
  return left?.length ? { ...rest, who: left } : rest;
}

/**
 * The plans of the new series; the key stays missing when `s` has none.
 * @param stay ids of the soldiers who stay (empty = none)
 */
export function keptRoomPlans(s: AppState, stay: ReadonlySet<number>): Partial<AppState> {
  if (!s.roomPlans) return {};
  const stays = (ref: WhoRef) => !ref.startsWith('p:') || stay.has(+ref.slice(2));
  const roomPlans = s.roomPlans.map(
    (p): RoomPlan => ({
      ...p,
      items: p.items.map((it) => (it.slots ? { ...it, slots: it.slots.map((x) => keptSlot(x, stays)) } : it)),
    }),
  );
  return { roomPlans };
}
