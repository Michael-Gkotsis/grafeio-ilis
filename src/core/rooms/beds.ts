// Beds of the drawings as other screens ask for them: how many a θάλαμος offers.
//
// Purpose: `drawnBeds` = the beds of each θάλαμος with a κάτοψη, for «Νέα ΕΣΣΟ…».
// Does NOT: give a bed (commands/handlers/roomPlaces.ts) or count the whole coverage (coverage.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: the drawing knows the beds, so nobody types their number again.
// Covering test: test/room-cards.test.ts.
import type { AppState } from '../model/state';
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
