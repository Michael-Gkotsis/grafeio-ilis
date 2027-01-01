// The beds and the φοριαμοί on a unit's own form: the parts «Κρεβάτι» / «Φοριαμός» and the list «Κρεβάτια: Θάλαμος 3».
//
// Purpose: `isPlacePart` / `placePart` (what the two parts write of a person), `withPlaces` (a combination getter that
//   knows them), the sources `beds:<room>` (soldiers) and `beds:c:<planId>` (στελέχη) with their names (`isBedSource`,
//   `bedGroup`, `bedLabel`) and their rows (`bedRows`: one row for each level in order, also the free ones).
// Does NOT: find or count places (core/rooms does) or write a file.
// Owner layer: core/excel-in (pure).
// Why: a unit has its own paper of a θάλαμος and wants it filled. A version before this reads neither the parts nor the
//   sources, so its map reader refuses the whole map and never prints half of it. A list of beds is never mixed with
//   other sources: its rows are places, not only people.
// @decision Michael 1/1/2027: «be able to use those data also in entipa etc etc».
// Covering test: test/cell-map-beds.test.ts.
import type { Person } from '../model/person';
import { roomLong } from '../model/roomNames';
import type { WhoRef } from '../model/roomPlan';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { bedSlots, stateOfSlot } from '../rooms/paper';
import { slotCode } from '../rooms/pieces';
import { placeWords } from '../rooms/placeText';
import { cadrePlans, planName, planOfRoom, soldierPlans } from '../rooms/plans';

/** The two parts of a person that come from the κάτοψη. */
export const PLACE_PARTS = ['bed', 'locker'] as const;
/** One of `PLACE_PARTS`. */
export type PlacePart = (typeof PLACE_PARTS)[number];
/** True for «Κρεβάτι» / «Φοριαμός». */
export const isPlacePart = (part: string): part is PlacePart => (PLACE_PARTS as readonly string[]).includes(part);

/** What `part` writes of the person `who`; '' when he has no such place. */
export function placePart(s: AppState, who: WhoRef, part: PlacePart): string {
  const words = placeWords(s, who);
  return part === 'bed' ? words.bed : words.lockers;
}

/** `plain` (what a combination gets of the person) with the two parts of the κάτοψη. */
export const withPlaces =
  <P extends string>(s: AppState, who: WhoRef, plain: (part: P) => string): ((part: P) => string) =>
  (part) =>
    isPlacePart(part) ? placePart(s, who, part) : plain(part);

const BEDS = /^beds:(?:([1-9]\d?)|c:([^+~:\s]{1,60}))$/;

/** True for a source that is the beds of one θάλαμος. */
export const isBedSource = (state: string): boolean => BEDS.test(state);

/** The plan of the source, or undefined when it is gone. */
function planOf(s: Pick<AppState, 'roomPlans'>, state: string) {
  const [, room, id] = BEDS.exec(state) ?? [];
  return room ? planOfRoom(s, Number(room)) : cadrePlans(s).find((plan) => plan.id === id);
}

/** «Κρεβάτια: Θάλαμος 3», or the name of a θάλαμος of στελέχη when the plans are given. */
export function bedLabel(state: string, s?: Pick<AppState, 'settings' | 'roomPlans'>): string {
  const plan = s ? planOf(s, state) : undefined;
  if (s && plan) return 'Κρεβάτια: ' + planName(s, plan);
  const room = BEDS.exec(state)?.[1];
  return 'Κρεβάτια: ' + (room ? 'Θάλαμος ' + room : 'στελεχών');
}

/** The group of the screen: one source for each drawn θάλαμος. Empty with no κάτοψη. */
export function bedGroup(
  settings: Pick<Settings, 'rooms'>,
  roomPlans: AppState['roomPlans'],
): { value: string; label: string }[] {
  const item = (value: string, name: string) => ({ value, label: 'Κρεβάτια: ' + name });
  return [
    ...soldierPlans({ roomPlans }).map((plan) => item('beds:' + plan.room, roomLong(settings, plan.room!))),
    ...cadrePlans({ roomPlans }).map((plan) => item('beds:c:' + plan.id, plan.name)),
  ];
}

/** A person with nothing written: a free level, or the shell of a στέλεχος. */
const nobody = (id: number, room: number | null): Person => ({
  id,
  rank: '',
  spec: '',
  last: '',
  first: '',
  father: '',
  asm: '',
  phone: '',
  room,
  si: '',
  post: null,
  role: null,
  essos: '',
  attached: false,
  active: true,
  notes: '',
});

/** A στέλεχος as a person of a list (the parts a record of cadre does not have stay empty). */
function memberRow(s: AppState, who: WhoRef, id: number): Person {
  const c = s.cadreList.find((x) => `c:${x.id}` === who);
  return c
    ? {
        ...nobody(id, null),
        rank: c.rank,
        origin: c.origin,
        spec: c.spec || '',
        last: c.last,
        first: c.first,
        phone: c.phone || '',
        weapon: c.weapon,
      }
    : nobody(id, null);
}

/** One level of the list of beds, in the shape of a list row. */
export interface BedListRow {
  p: Person;
  from: string;
  to: string;
  /** «ΧΑΛΑΣΜΕΝΟ», «ΚΡΑΤΗΜΕΝΟ: …» or ''. */
  note: string;
  ret: string;
  /** The number of the level («1Α»). */
  bed: string;
  /** Who is on it; missing = free, broken or kept. */
  who?: WhoRef;
}

/** Every level of the θάλαμος of `state`, by the number of the bed and from the top; none when its κάτοψη is gone. */
export function bedRows(s: AppState, state: string): BedListRow[] {
  const plan = planOf(s, state);
  if (!plan) return [];
  return bedSlots(s, plan).map((at, i): BedListRow => {
    const who = at.live[0];
    const man = who?.startsWith('p:') ? s.people.find((x) => `p:${x.id}` === who) : undefined;
    // a free level has its own key, never the id of a soldier
    const p = man ?? (who ? memberRow(s, who, -1 - i) : nobody(-1 - i, plan.room ?? null));
    return {
      p,
      from: '',
      to: '',
      note: stateOfSlot(at.item, at.i),
      ret: '',
      bed: slotCode(at.item, at.i),
      ...(who ? { who } : {}),
    };
  });
}
