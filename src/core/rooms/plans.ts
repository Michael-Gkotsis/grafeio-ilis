// Look-ups and small answers about the stored κατόψεις.
//
// Purpose: `planOfRoom`, `soldierPlans`, `cadrePlans`, `planName`, `countsOf` and `cleanCopy` (a drawing without names).
// Does NOT: change the state (core/commands/handlers/roomPlans.ts) or decide who counts on a place (valid.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the screens, the papers and the commands ask the same questions.
// Covering test: test/room-plans.test.ts.
import type { RoomItem, RoomPlan, RoomSlot } from '../model/roomPlan';
import { roomLong } from '../model/roomNames';
import type { AppState } from '../model/state';
import { isBed, isLock } from './pieces';

type Plans = Pick<AppState, 'roomPlans'>;

/** The κάτοψη of the soldiers' room `n`, when it has one. */
export const planOfRoom = (s: Plans, n: number): RoomPlan | undefined =>
  (s.roomPlans ?? []).find((p) => p.kind === 's' && p.room === n);

/** The κατόψεις of the soldiers, in the order of the rooms. */
export const soldierPlans = (s: Plans): RoomPlan[] =>
  (s.roomPlans ?? []).filter((p) => p.kind === 's').sort((a, b) => (a.room ?? 0) - (b.room ?? 0));

/** The κατόψεις of the στελέχη, in the order they were made. */
export const cadrePlans = (s: Plans): RoomPlan[] => (s.roomPlans ?? []).filter((p) => p.kind === 'c');

/** The value of the route param `rmId` of a plan: the room number of soldiers, the plan id of στελέχη. */
export const planRouteId = (plan: RoomPlan): number | string => (plan.kind === 's' ? plan.room! : plan.id);

/** The name people read: «Θάλαμος 3» or the room's own name for soldiers, the typed name for στελέχη. */
export const planName = (s: Pick<AppState, 'settings'>, plan: RoomPlan): string =>
  plan.kind === 's' && plan.room ? roomLong(s.settings, plan.room) : plan.name;

/**
 * `beds` = levels of beds and `lockers` = doors of φοριαμοί, both without the broken ones. `off` and `hold` = broken and
 * kept levels of beds (a kept level is also in `beds`).
 */
export function countsOf(plan: RoomPlan): { beds: number; lockers: number; off: number; hold: number } {
  const places = (test: (k: string) => boolean): RoomSlot[] =>
    plan.items.flatMap((it) => (test(it.k) ? (it.slots ?? []) : []));
  const beds = places(isBed);
  const off = beds.filter((x) => x.st === 'off').length;
  return {
    beds: beds.length - off,
    lockers: places(isLock).filter((x) => x.st !== 'off').length,
    off,
    hold: beds.filter((x) => x.st === 'hold').length,
  };
}

/** A place with no person, nothing kept and no text. The number and «broken» stay. */
function cleanSlot(slot: RoomSlot): RoomSlot {
  const { who: _who, txt: _txt, st, ...rest } = slot;
  return { ...rest, ...(st === 'off' && { st }) };
}

/** The same drawing with new ids (plan and pieces) and no people on it. The input is not changed. */
export function cleanCopy(plan: RoomPlan, newId: () => string): RoomPlan {
  const items = plan.items.map(
    (it): RoomItem => ({ ...it, id: newId(), ...(it.slots && { slots: it.slots.map(cleanSlot) }) }),
  );
  return { ...plan, id: newId(), items };
}
