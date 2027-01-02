// Who of the stored places counts now.
//
// Purpose: `liveWho`: the refs of a place that count with today's people, or with those in the strength on a given day.
// Does NOT: change the plan. Nothing removes a ref when a man leaves, is deleted or changes room.
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: an older version moves or removes a man without knowing about the plans, so the plan is judged when it is read.
// @decision Michael 1/1/2027: a man who goes out of the strength leaves his bed and φοριαμοί free; a man who gets
//   another θάλαμος leaves his bed.
// Covering tests: test/room-plans.test.ts, test/room-night-day.test.ts.
import { cadreOn, soldierOn } from '../people/strengthDay';
import type { ISODate } from '../lib/dates';
import type { Settings } from '../model/settings';
import type { RoomItem, RoomPlan, WhoRef } from '../model/roomPlan';
import type { AppState } from '../model/state';
import { isBed } from './pieces';

/** The day asked about, when it is not «now»; the settings say which planned moves count. */
export type OnDay = { day: ISODate; settings: Settings };

/**
 * A function that gives the refs of place `i` of a piece that count now. A soldier counts while in strength (`active`),
 * and on a BED of a soldiers' plan only when his own room is the room of the plan. A cadre member counts while in
 * strength. A bed of a plan of στελέχη takes only cadre. A broken or kept place has nobody; its refs stay stored, so
 * the man is back when it is repaired. With `on` (the night of another day) «in strength» is judged on that day.
 */
export function liveWho(
  s: Pick<AppState, 'people' | 'cadreList'>,
  on?: OnDay,
): (plan: RoomPlan, item: RoomItem, i: number) => WhoRef[] {
  const soldiers = new Map<string, number | undefined>(
    s.people.flatMap((p) =>
      (on ? soldierOn(on, p, on.day) : p.active) ? [[`p:${p.id}`, p.room] as [string, number | undefined]] : [],
    ),
  );
  const cadre = new Set<string>(s.cadreList.flatMap((c) => ((on ? cadreOn(c, on.day) : c.active) ? [`c:${c.id}`] : [])));
  return (plan, item, i) => {
    const bed = isBed(item.k);
    if (item.slots?.[i]?.st) return [];
    return (item.slots?.[i]?.who ?? []).filter((ref) => {
      if (ref.startsWith('c:')) return cadre.has(ref);
      if (!soldiers.has(ref)) return false;
      return !bed || (plan.kind === 's' && soldiers.get(ref) === plan.room);
    });
  };
}
