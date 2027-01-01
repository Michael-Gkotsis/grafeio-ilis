// The drawings of three θάλαμοι for the browser mode (`npm run ds:local`) and the benches.
//
// Purpose: `mockRoomPlans` = a ready layout for each of the rooms 1 to 3; `withMockPeople` puts the sample's soldiers of
//   each room on most beds and φοριαμοί. Made-up data only.
// Does NOT: read or write a database, and is never part of the real app.
// Owner layer: renderer/shared/api. Why: a file apart from mockApi.ts, which is over 400 lines and may only shrink.
// Covering test: test/rooms-screen.test.ts.
import type { RoomItem, RoomPlan, WhoRef } from '../../../core/model/roomPlan';
import { roomCfg } from '../../../core/model/settingsAccess';
import type { AppState } from '../../../core/model/state';
import { layoutItems, type LayoutId } from '../../../core/rooms/layouts';
import { isBed, isLock } from '../../../core/rooms/pieces';

const SIZE = { w: 860, h: 610 };
const ROOMS: [number, LayoutId, number][] = [
  [1, 'bunks2', 10],
  [2, 'bunkLock', 8],
  [3, 'mixed', 8],
];

/** Plans for the rooms 1 to 3 that the unit has. */
export function mockRoomPlans(s: Pick<AppState, 'settings'>): RoomPlan[] {
  let n = 0;
  return ROOMS.filter(([room]) => room <= roomCfg(s.settings).n).map(([room, layout, bunks]) => {
    const id = `room${room}`;
    const want = { bunks, singles: layout === 'mixed' ? 4 : 0, lockers: 14, gap: 30 };
    const items = layoutItems(layout, SIZE, want, () => `${id}-${++n}`);
    return { id, kind: 's', room, name: '', ...SIZE, items };
  });
}

/**
 * The plans with the sample's soldiers on them, by rule: the soldiers of a room take its beds in order (the last one stays
 * with no bed) and one φοριαμός each; every sixth one shares with the soldier before.
 */
export function withMockPeople(plans: RoomPlan[], s: Pick<AppState, 'people'>): RoomPlan[] {
  return plans.map((plan) => {
    const here = s.people.filter((p) => p.active && p.room === plan.room).map((p): WhoRef => `p:${p.id}`);
    const beds = plan.items.reduce((n, it) => n + (isBed(it.k) ? (it.slots?.length ?? 0) : 0), 0);
    const housed = here.slice(0, Math.max(0, Math.min(beds, here.length - 1)));
    const doors = housed.reduce<WhoRef[][]>((list, who, i) => {
      if (i % 6 === 5) list[list.length - 1].push(who);
      else list.push([who]);
      return list;
    }, []);
    let bed = 0;
    let door = 0;
    const fill = (it: RoomItem): RoomItem => {
      if (!isBed(it.k) && !isLock(it.k)) return it;
      const slots = (it.slots ?? []).map((slot) => {
        const who = isBed(it.k) ? (housed[bed] ? [housed[bed++]] : undefined) : doors[door++];
        return who ? { ...slot, who } : slot;
      });
      return { ...it, slots };
    };
    return { ...plan, items: plan.items.map(fill) };
  });
}
