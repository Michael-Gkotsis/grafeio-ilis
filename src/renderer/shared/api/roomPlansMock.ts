// The drawings of three θάλαμοι for the browser mode (`npm run ds:local`) and the benches.
//
// Purpose: `mockRoomPlans` = a ready layout for each of the rooms 1 to 3, with made-up data only.
// Does NOT: give a person a bed, and is never part of the real app.
// Owner layer: renderer/shared/api. Why: a file apart from mockApi.ts, which is over 400 lines and may only shrink.
// Covering test: test/rooms-screen.test.ts.
import type { RoomPlan } from '../../../core/model/roomPlan';
import { roomCfg } from '../../../core/model/settingsAccess';
import type { AppState } from '../../../core/model/state';
import { layoutItems, type LayoutId } from '../../../core/rooms/layouts';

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
