// The bed and the φοριαμοί of one person as one short text each («8Α», «Φ7, Φ8», «3 (Θ2)»).
//
// Purpose: `placeWords(s, who)` for a column of a table and for a cell of a unit's own form.
// Does NOT: find the places (`placesOf`, coverage.ts) or write the lists of a κάτοψη (paper.ts).
// Owner layer: core/rooms (pure: no fs, no Electron, no React).
// Why: «Αναλύσεις», «Έντυπα» and «Χάρτης…» must write a place the same way.
// Covering test: test/tableview-rooms.test.ts.
import type { RoomPlan, WhoRef } from '../model/roomPlan';
import { roomName } from '../model/roomNames';
import type { AppState } from '../model/state';
import { placesOf } from './coverage';
import { planName } from './plans';

/** «Θ3» (or the own name) of a θάλαμος of soldiers; the name of a θάλαμος of στελέχη. */
export const roomShort = (s: Pick<AppState, 'settings'>, plan: RoomPlan): string =>
  plan.kind === 's' ? roomName(s.settings, plan.room!) : planName(s, plan);

/**
 * The places of one person as text, '' when he has none. A code alone = in his own θάλαμος (a στέλεχος: a φοριαμός in
 * the θάλαμος of his bed); else the θάλαμος follows in brackets.
 */
export function placeWords(s: AppState, who: WhoRef): { bed: string; lockers: string } {
  const { bed, lockers } = placesOf(s, who);
  const room = who.startsWith('p:') ? s.people.find((p) => `p:${p.id}` === who)?.room : undefined;
  const named = (code: string, id: string, here: boolean) => {
    const plan = s.roomPlans?.find((p) => p.id === id);
    return here || !plan ? code : `${code} (${roomShort(s, plan)})`;
  };
  const own = (id: string) => room != null && s.roomPlans?.find((p) => p.id === id)?.room === room;
  return {
    bed: bed ? named(bed.code, bed.plan, own(bed.plan)) : '',
    lockers: lockers.map((d) => named(d.code, d.plan, !d.other)).join(', '),
  };
}
