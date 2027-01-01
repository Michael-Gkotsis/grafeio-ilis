// Beds of the drawings as other screens ask for them: how many a θάλαμος offers, and who waits for one.
//
// Purpose: `drawnBeds` (the beds of each θάλαμος with a κάτοψη, for «Νέα ΕΣΣΟ…») and `bedlessNow` (who «Σήμερα» counts
//   as «Χωρίς κρεβάτι»).
// Does NOT: give a bed (commands/handlers/roomPlaces.ts) or count the whole coverage (coverage.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: a θάλαμος that nobody drew says nothing about its beds, so its people are not asked for one.
// Covering test: test/room-cards.test.ts.
import type { WhoRef } from '../model/roomPlan';
import type { AppState } from '../model/state';
import { noBedList } from './coverage';
import { soldierPlans } from './plans';
import { roomIndex } from './roomIndex';

/** The beds of one drawn θάλαμος of soldiers. */
export interface DrawnBeds {
  /** Levels of beds that are neither broken nor kept. */
  beds: number;
  /** Of those, how many a member of the cadre sleeps on. */
  cadre: number;
}

/** The drawn θάλαμοι of soldiers, by room number as text. */
export function drawnBeds(s: Pick<AppState, 'roomPlans' | 'people' | 'cadreList'>): Record<string, DrawnBeds> {
  const out: Record<string, DrawnBeds> = Object.fromEntries(
    soldierPlans(s).map((p) => [String(p.room), { beds: 0, cadre: 0 }]),
  );
  for (const at of roomIndex(s).slots) {
    const n = out[String(at.plan.room)];
    if (!n || !at.bed || at.plan.kind !== 's' || at.item.slots?.[at.i]?.st) continue;
    n.beds++;
    if (at.live.some((ref) => ref.startsWith('c:'))) n.cadre++;
  }
  return out;
}

/**
 * The people with no bed that a bed can be found for: a soldier whose θάλαμος has a drawing; a soldier with no θάλαμος
 * while a bed of the soldiers is free; a member of the cadre who lives in while any bed is free. Empty with no drawing.
 */
export function bedlessNow(s: AppState): WhoRef[] {
  if (!s.roomPlans?.length) return [];
  const drawn = new Set(soldierPlans(s).map((p) => p.room));
  const free = roomIndex(s).slots.filter((at) => at.bed && !at.live.length && !at.item.slots?.[at.i]?.st);
  const soldierBed = free.some((at) => at.plan.kind === 's');
  const rooms = new Map(s.people.map((p) => [`p:${p.id}`, p.room]));
  return noBedList(s).filter((ref) => {
    if (ref.startsWith('c:')) return free.length > 0;
    const room = rooms.get(ref);
    return room == null ? soldierBed : drawn.has(room);
  });
}
