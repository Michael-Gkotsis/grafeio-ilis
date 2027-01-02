// One pass over the κατόψεις: every place with who counts on it, and the places of each person.
//
// Purpose: `roomIndex(s)`: `slots` (every level of a bed and door of a φοριαμός), `bedOf` and `lockersOf` by person.
// Does NOT: sort, name or change anything (plans.ts, places.ts); who counts is `liveWho` (valid.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: cards and lists ask for many people, so the answer is kept while `roomPlans`, `people` and `cadreList` are the same
//   arrays (a command always makes new ones).
// Covering test: test/room-coverage.test.ts.
import type { RoomItem, RoomPlan, WhoRef } from '../model/roomPlan';
import type { AppState } from '../model/state';
import { isBed, isLock } from './pieces';
import { liveWho, type OnDay } from './valid';

/** One place of a κάτοψη with the refs that count on it now (none on a broken or kept place). */
export interface SlotAt {
  plan: RoomPlan;
  item: RoomItem;
  i: number;
  /** A level of a bed; false = a door of a φοριαμός. */
  bed: boolean;
  live: WhoRef[];
}

/** The places in the order of the stored plans, and who is where. A person has one bed and any number of doors. */
export interface RoomIndex {
  slots: SlotAt[];
  bedOf: Map<WhoRef, SlotAt>;
  lockersOf: Map<WhoRef, SlotAt[]>;
}

type Who = Pick<AppState, 'roomPlans' | 'people' | 'cadreList'>;

const NONE: RoomPlan[] = [];
const cache = new WeakMap<RoomPlan[], { people: unknown; cadre: unknown; index: RoomIndex }>();

function build(s: Who, on?: OnDay): RoomIndex {
  const live = liveWho(s, on);
  const slots = (s.roomPlans ?? NONE).flatMap((plan) =>
    plan.items.flatMap((item) => {
      const bed = isBed(item.k);
      if (!bed && !isLock(item.k)) return [];
      return (item.slots ?? []).map((_, i): SlotAt => ({ plan, item, i, bed, live: live(plan, item, i) }));
    }),
  );
  const bedOf = new Map<WhoRef, SlotAt>();
  const lockersOf = new Map<WhoRef, SlotAt[]>();
  for (const at of slots)
    for (const who of at.live) {
      if (at.bed) {
        if (!bedOf.has(who)) bedOf.set(who, at);
        continue;
      }
      const doors = lockersOf.get(who);
      if (doors) doors.push(at);
      else lockersOf.set(who, [at]);
    }
  return { slots, bedOf, lockersOf };
}

/** The index of today's plans and people (shared: do not change it), or of the people of the day `on` (made each time). */
export function roomIndex(s: Who, on?: OnDay): RoomIndex {
  if (on) return build(s, on);
  const plans = s.roomPlans ?? NONE;
  const old = cache.get(plans);
  if (old && old.people === s.people && old.cadre === s.cadreList) return old.index;
  const index = build(s);
  cache.set(plans, { people: s.people, cadre: s.cadreList, index });
  return index;
}
