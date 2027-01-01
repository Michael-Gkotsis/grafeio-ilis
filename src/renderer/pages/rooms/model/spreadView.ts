// The proposal of «Μοίρασε όσους λείπουν» as the window shows it.
//
// Purpose: `proposal` = the beds and φοριαμοί of `spreadBeds` / `spreadLockers`, one row for each man, and who is left.
// Does NOT: change anything; the button runs ONE `spreadPlaces` with `beds` and `lockers`.
// Owner layer: renderer/pages/rooms (pure). Why: in one θάλαμος only its people are given places, also when «σε άλλον
//   θάλαμο» sends some of them away.
// Covering test: test/rooms-people.test.ts.
import type { RoomPlan, WhoRef } from '../../../../core/model/roomPlan';
import { roomLong } from '../../../../core/model/roomNames';
import type { AppState } from '../../../../core/model/state';
import { type Give, whoName } from '../../../../core/rooms/places';
import { slotCode } from '../../../../core/rooms/pieces';
import { planName } from '../../../../core/rooms/plans';
import { roomIndex, type SlotAt } from '../../../../core/rooms/roomIndex';
import { spreadBeds, spreadLockers, type Left, type Spread } from '../../../../core/rooms/spread';
import { BOTH, type Kinds } from './kinds';
import { bedName, personOf } from './people';

export interface SpreadOpts {
  /** A man whose own θάλαμος is full goes to another one. */
  move: boolean;
  /** Two or three on a φοριαμός when there are not enough. */
  share: boolean;
}

export interface SpreadRow {
  who: WhoRef;
  name: string;
  bed: string;
  locker: string;
  /** «→ Θάλαμος 5» when his θάλαμος changes. */
  moves: string;
}

export interface Proposal {
  beds: Give[];
  lockers: Give[];
  rows: SpreadRow[];
  left: { who: WhoRef; name: string; why: string }[];
}

// The beds: all of them, or the ones of one θάλαμος and of the people it has no room for.
function bedsOf(s: AppState, plan: RoomPlan | null, move: boolean): Spread {
  if (!plan) return spreadBeds(s, { move });
  const here = spreadBeds(s, { plans: [plan.id], move });
  if (!move || !here.left.length) return here;
  const full = new Set(here.left.map((x) => x.who));
  const away = spreadBeds(s, { move: true }).give.filter((g) => full.has(g.who));
  const gone = new Set(away.map((g) => g.who));
  return { give: [...here.give, ...away], left: here.left.filter((x) => !gone.has(x.who)) };
}

// The φοριαμοί: of the same people, also of those who only now get a bed.
function locksOf(s: AppState, plan: RoomPlan | null, share: boolean, beds: Give[]): Spread {
  if (!plan) return spreadLockers(s, { share, beds });
  const sleeping = [...roomIndex(s).bedOf].flatMap(([who, at]) => (at.plan.id === plan.id ? [who] : []));
  return spreadLockers(s, { share, beds, only: new Set([...sleeping, ...beds.map((g) => g.who)]) });
}

function rowsOf(s: AppState, beds: Give[], lockers: Give[]): SpreadRow[] {
  const slots = new Map(roomIndex(s).slots.map((at) => [`${at.plan.id}:${at.item.id}:${at.i}`, at]));
  const at = (g: Give | undefined): SlotAt | undefined => g && slots.get(`${g.plan}:${g.item}:${g.slot}`);
  const bedOf = new Map(beds.map((g) => [g.who, g]));
  const lockOf = new Map(lockers.map((g) => [g.who, g]));
  return [...new Set([...bedOf.keys(), ...lockOf.keys()])].map((who) => {
    const bed = at(bedOf.get(who));
    const lock = at(lockOf.get(who));
    const room = (personOf(s, who) as { room?: number | null } | undefined)?.room;
    const moved = bed && bed.plan.kind === 's' && bed.plan.room !== room;
    return {
      who,
      name: whoName(s, who),
      bed: bed ? bedName(bed) + (moved ? '' : `, ${planName(s, bed.plan)}`) : '',
      locker: lock ? slotCode(lock.item, lock.i) : '',
      moves: moved ? `→ ${roomLong(s.settings, bed.plan.room!)}` : '',
    };
  });
}

// The names of one line; the rest is a number.
const NAMES = 5;

/** One line for each reason: «Δεν βρέθηκε …: 7 άτομα (Α, Β …)». A θάλαμος that nobody drew says only how many. */
export function leftLines(left: Proposal['left']): string[] {
  const by = new Map<string, string[]>();
  for (const x of left) by.set(x.why, [...(by.get(x.why) ?? []), x.name]);
  return [...by].map(([why, names]) => {
    if (why.endsWith('κάτοψη')) return `${why}: ${names.length === 1 ? '1 άτομο' : `${names.length} άτομα`}`;
    const more = names.length > NAMES ? ` και ${names.length - NAMES} ακόμα` : '';
    return `${why}: ${names.slice(0, NAMES).join(', ')}${more}`;
  });
}

// Only the people of the sides on the screen: the rooms are never mixed (spread.ts keeps each kind in its own beds).
function ofKinds(x: Spread, kinds: Kinds): Spread {
  const ok = ({ who }: { who: WhoRef }) => (who.startsWith('c:') ? kinds.c : kinds.s);
  return { give: x.give.filter(ok), left: x.left.filter(ok) };
}

/**
 * @param plan - one θάλαμος, or null for all of them
 * @param kinds - whose people are given places
 */
export function proposal(s: AppState, plan: RoomPlan | null, o: SpreadOpts, kinds: Kinds = BOTH): Proposal {
  const beds = ofKinds(bedsOf(s, plan, o.move), kinds);
  const lockers = ofKinds(locksOf(s, plan, o.share, beds.give), kinds);
  const left = (list: Left[]) => list.map((x) => ({ ...x, name: whoName(s, x.who) }));
  return {
    beds: beds.give,
    lockers: lockers.give,
    rows: rowsOf(s, beds.give, lockers.give),
    left: left([...beds.left, ...lockers.left]),
  };
}
