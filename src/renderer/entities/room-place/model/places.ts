// The words of a person's bed and φοριαμοί, as the cards and the soldier form write them.
//
// Purpose: `cardPlaces` (the rows «Κρεβάτι» and «Φοριαμός» of a card) and `freedBedText` (the line of the form when the
//   θάλαμος changes).
// Does NOT: draw (ui/PlaceRows.tsx) or change a plan.
// Owner layer: renderer/entities/room-place (pure). Covering test: test/room-cards.test.ts.
import type { WhoRef } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { placesOf, type PersonPlace } from '../../../../core/rooms/coverage';
import { planOfRoom } from '../../../../core/rooms/plans';
import { roomIndex } from '../../../../core/rooms/roomIndex';

const LEVELS: Record<number, string[]> = { 2: ['άνω', 'κάτω'], 3: ['άνω', 'μέση', 'κάτω'] };

/** Where a press on a row of the card goes: route params of the view `rooms`. */
export type PlaceLink = { rmId?: number; rmWho?: WhoRef; rmTab?: 'nobed' };

/** One row of a card. `to` missing = plain text. */
export interface PlaceLine {
  text: string;
  to?: PlaceLink;
}

/** The rows of a card. `bed` / `lockers` null = no row. */
export interface CardPlaces {
  bed: PlaceLine | null;
  lockers: PlaceLine | null;
}

/** «8 κάτω (8Κ)»; a single bed is only its number. */
function bedText(s: AppState, who: WhoRef, bed: PersonPlace): string {
  const at = roomIndex(s).bedOf.get(who)!;
  const level = LEVELS[at.item.slots?.length ?? 0]?.[at.i];
  return level ? `${at.item.no ?? ''} ${level} (${bed.code})` : bed.code;
}

/** «Φ7, Θάλαμος 2 (με άλλους 2)». `named` = also say the θάλαμος of a door that is not marked `other`. */
function lockerText(s: AppState, who: WhoRef, lockers: PersonPlace[], named: boolean): string {
  const doors = roomIndex(s).lockersOf.get(who) ?? [];
  const parts = lockers.map((x, i) => {
    const others = doors[i].live.length - 1;
    const shared = others ? ` (${others === 1 ? 'με άλλον' : 'με άλλους'} ${others})` : '';
    return x.code + (x.other || named ? ', ' + x.name : '') + shared;
  });
  // a part that has a comma of its own needs another mark between the parts
  return parts.join(parts.some((p) => p.includes(',')) ? ' · ' : ', ');
}

/** The link to the drawing of a plan of soldiers with this person chosen; a plan of στελέχη has no page by number. */
function linkTo(s: AppState, planId: string, who: WhoRef): PlaceLink | undefined {
  const plan = s.roomPlans?.find((p) => p.id === planId);
  return plan?.kind === 's' ? { rmId: plan.room, rmWho: who } : undefined;
}

/** The row «Χωρίς κρεβάτι», when a bed can be expected. */
function noBedLine(s: AppState, who: WhoRef): PlaceLine | null {
  if (who.startsWith('c:')) {
    const c = s.cadreList.find((x) => `c:${x.id}` === who);
    return c?.livesIn ? { text: 'Χωρίς κρεβάτι', to: { rmTab: 'nobed' } } : null;
  }
  const room = s.people.find((p) => `p:${p.id}` === who)?.room;
  const plan = room == null ? undefined : planOfRoom(s, room);
  return plan ? { text: 'Χωρίς κρεβάτι', to: { rmId: plan.room, rmWho: who } } : null;
}

/** The rows of the card of `who` (a person in strength). With no stored κάτοψη there are none. */
export function cardPlaces(s: AppState, who: WhoRef): CardPlaces {
  if (!s.roomPlans?.length) return { bed: null, lockers: null };
  const { bed, lockers } = placesOf(s, who);
  const cadre = who.startsWith('c:');
  return {
    bed: bed
      ? { text: bedText(s, who, bed) + (cadre ? ', ' + bed.name : ''), to: linkTo(s, bed.plan, who) }
      : noBedLine(s, who),
    lockers: lockers.length
      ? { text: lockerText(s, who, lockers, cadre && !bed), to: linkTo(s, lockers[0].plan, who) }
      : null,
  };
}

/**
 * «Το κρεβάτι 8Κ στον Θάλαμο 3 ελευθερώνεται.» when the soldier has a bed and the form gives him another θάλαμος
 * (`room` null = none); else ''.
 */
export function freedBedText(s: AppState, pid: number, room: number | null | undefined): string {
  if (!s.roomPlans?.length) return '';
  const { bed } = placesOf(s, `p:${pid}`);
  if (!bed || s.roomPlans.find((p) => p.id === bed.plan)?.room === room) return '';
  // the accusative of «Θάλαμος 3»; an own name of a room stays as it is
  const where = bed.name.startsWith('Θάλαμος ')
    ? ' στον Θάλαμο ' + bed.name.slice('Θάλαμος '.length)
    : ` (${bed.name})`;
  return `Το κρεβάτι ${bed.code}${where} ελευθερώνεται.`;
}
