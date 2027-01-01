// A made-up office with cadre, their duties and absences, weapons, vehicles, exits, leaves and medical records.
import type { TableDef, ThingKey } from '../../src/core/tableview';
import type { AppState } from '../../src/shared/domain';
import type { RoomPlan, WhoRef } from '../../src/core/model/roomPlan';
import { benchState } from '../../bench/state';
import { roomPlan } from './room-world';

export const TODAY = '2026-12-15';
export const WHEN = { today: TODAY, now: 9 * 60 + 41 };

let kept: AppState | undefined;

/** Built once for each test file: the full setup takes some seconds. */
export function thingsWorld(): AppState {
  if (!kept) {
    const s = benchState({ n: 60, days: 40, fut: 8, end: TODAY, unit: true, full: true });
    kept = { ...s, roomPlans: plansOf(s) };
  }
  return kept;
}

/** Two drawn θάλαμοι and one of στελέχη, with a few people in beds and on φοριαμοί. */
function plansOf(s: AppState): RoomPlan[] {
  const put = (plan: RoomPlan, refs: WhoRef[]): RoomPlan => {
    const left = [...refs];
    const doors = [...refs];
    return {
      ...plan,
      items: plan.items.map((it) => ({
        ...it,
        slots: it.slots?.map((slot) => {
          const who = (it.k === 'lock1' ? doors : left).shift();
          return who ? { ...slot, who: [who] } : slot;
        }),
      })),
    };
  };
  const soldiers = (room: number): WhoRef[] =>
    s.people.filter((p) => p.active && p.room === room).map((p): WhoRef => `p:${p.id}`);
  const cadre = s.cadreList.filter((c) => c.active).map((c): WhoRef => `c:${c.id}`);
  return [
    put(roomPlan('p1', 1, 4, 5), soldiers(1).slice(0, 5)),
    put(roomPlan('p2', 2, 3, 3), soldiers(2).slice(0, 4)),
    put(roomPlan('pc', null, 1, 2), cadre.slice(0, 2)),
  ];
}

/** A table of one kind of thing, over one day unless `period` says else. */
export const thingDef = (of: ThingKey, cols: string[], more: Partial<TableDef> = {}): TableDef => ({
  v: 1,
  row: { by: 'thing', of },
  cols,
  period: { k: 'range', from: TODAY, to: TODAY },
  ...more,
});
