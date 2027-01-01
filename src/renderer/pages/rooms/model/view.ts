// What the screen «Θάλαμοι» shows: the rooms, their words, and who would lose a place.
//
// Purpose: pure functions of the overview, the one-room page and the copy window.
// Does NOT: draw (ui/), change a plan (draw.ts) or run a command.
// Owner layer: renderer/pages/rooms (pure). Covering test: test/rooms-view.test.ts.
import type { RoomItem, RoomPlan } from '../../../../core/model/roomPlan';
import { roomLong } from '../../../../core/model/roomNames';
import { roomCfg } from '../../../../core/model/settingsAccess';
import type { AppState } from '../../../../core/model/state';
import { isBed, isLock, slotCode } from '../../../../core/rooms/pieces';
import { countsOf, planOfRoom, soldierPlans } from '../../../../core/rooms/plans';
import { liveWho } from '../../../../core/rooms/valid';

type Rooms = Pick<AppState, 'roomPlans' | 'settings'>;
type People = Rooms & Pick<AppState, 'people' | 'cadreList'>;

/** One card of the overview. `exists` = false: a stored plan of a room the unit no longer has. */
export interface RoomRow {
  room: number;
  name: string;
  plan?: RoomPlan;
  exists: boolean;
}

/** Every room of the unit, and any room that only has a stored plan, by number. */
export function roomRows(s: Rooms): RoomRow[] {
  const n = roomCfg(s.settings).n;
  const extra = soldierPlans(s)
    .map((p) => p.room ?? 0)
    .filter((room) => room > n);
  const rooms = [...Array.from({ length: n }, (_, i) => i + 1), ...extra];
  return rooms.map((room) => ({
    room,
    name: roomLong(s.settings, room),
    plan: planOfRoom(s, room),
    exists: room <= n,
  }));
}

/** «1 κρεβάτι», «19 κρεβάτια». */
export const bedWord = (n: number): string => `${n} ${n === 1 ? 'κρεβάτι' : 'κρεβάτια'}`;
/** «1 φοριαμός», «16 φοριαμοί». */
export const lockWord = (n: number): string => `${n} ${n === 1 ? 'φοριαμός' : 'φοριαμοί'}`;
const peopleWord = (n: number): string => (n === 1 ? '1 άτομο' : `${n} άτομα`);

/** «19 κρεβάτια · 16 φοριαμοί», broken ones left out. */
export function countsLine(plan: RoomPlan): string {
  const c = countsOf(plan);
  return `${bedWord(c.beds)} · ${lockWord(c.lockers)}`;
}

/** The sums of all drawn rooms: beds, φοριαμοί and broken bed levels. */
export function totals(rows: RoomRow[]): { beds: number; lockers: number; off: number } {
  return rows.reduce(
    (sum, r) => {
      if (!r.plan) return sum;
      const c = countsOf(r.plan);
      return { beds: sum.beds + c.beds, lockers: sum.lockers + c.lockers, off: sum.off + c.off };
    },
    { beds: 0, lockers: 0, off: 0 },
  );
}

/** How many people have a bed in this plan today (a person on two levels counts once). */
export function peopleInBeds(s: People, plan: RoomPlan): number {
  const who = liveWho(s);
  const all = plan.items.flatMap((it) => (isBed(it.k) ? (it.slots ?? []).flatMap((_, i) => who(plan, it, i)) : []));
  return new Set(all).size;
}

/** «N άτομα χάνουν το κρεβάτι τους.» for the delete question; '' when nobody sleeps there. */
export function loseText(s: People, plan: RoomPlan): string {
  const n = peopleInBeds(s, plan);
  if (!n) return '';
  return n === 1 ? '1 άτομο χάνει το κρεβάτι του.' : `${peopleWord(n)} χάνουν το κρεβάτι τους.`;
}

/** A room the drawing can be copied to. `note` = what happens to a drawing that is there. */
export interface CopyTarget {
  room: number;
  name: string;
  has: boolean;
  note: string;
}

/** The other rooms of the unit, for «Αντιγραφή σε άλλους…». */
export function copyTargets(s: People, from: number): CopyTarget[] {
  return roomRows(s)
    .filter((r) => r.exists && r.room !== from)
    .map((r) => {
      const n = r.plan ? peopleInBeds(s, r.plan) : 0;
      const lose = n === 1 ? ', 1 άτομο χάνει τη θέση του' : n ? `, ${peopleWord(n)} χάνουν τη θέση τους` : '';
      return { room: r.room, name: r.name, has: !!r.plan, note: r.plan ? 'έχει κάτοψη, θα αλλάξει' + lose : '' };
    });
}

/** The rooms a room with no drawing can take a drawing from. */
export const sources = (rows: RoomRow[], room: number): RoomRow[] => rows.filter((r) => r.plan && r.room !== room);

const joined = (list: string[]): string => list.join(', ');

/** The name of one piece: «Κουκέτα 3», «Κρεβάτι 10», «Φοριαμός Φ7», else the name of the plain piece. */
export function pieceTitle(item: RoomItem, fallback: string): string {
  if (isBed(item.k)) return `${item.k === 'bed1' ? 'Κρεβάτι' : 'Κουκέτα'} ${item.no ?? ''}`.trim();
  if (isLock(item.k)) {
    const codes = (item.slots ?? []).map((_, i) => slotCode(item, i));
    return `${codes.length > 1 ? 'Φοριαμοί' : 'Φοριαμός'} ${joined(codes)}`;
  }
  return item.label || fallback;
}

/** The second line of a piece: «2 κρεβάτια: 3Α, 3Κ». '' for a piece with nothing to add. */
export function pieceSub(item: RoomItem): string {
  if (!isBed(item.k) || (item.slots?.length ?? 0) < 2) return '';
  return `${bedWord(item.slots!.length)}: ${joined(item.slots!.map((_, i) => slotCode(item, i)))}`;
}

const LEVEL_WORDS: Record<number, string[]> = { 1: ['μονό'], 2: ['άνω', 'κάτω'], 3: ['άνω', 'μέση', 'κάτω'] };

/** The word of place `i` of a piece: «άνω» / «κάτω» of a bunk, «Φ7» of a door. */
export function placeWord(item: RoomItem, i: number): string {
  if (isLock(item.k)) return slotCode(item, i);
  return LEVEL_WORDS[item.slots?.length ?? 0]?.[i] ?? '';
}

/** The word of a state of a place. */
export const stateWord = (st: 'off' | 'hold' | undefined): string =>
  st === 'off' ? 'Χαλασμένο' : st === 'hold' ? 'Κρατημένο' : 'Εντάξει';

/** The question of «Αποθήκευση» when people lose their bed; names at most 5. '' when nobody does. */
export function lostText(names: string[]): string {
  if (!names.length) return '';
  const head = names.length === 1 ? '1 άτομο μένει χωρίς κρεβάτι' : `${names.length} άτομα μένουν χωρίς κρεβάτι`;
  const more = names.length > 5 ? ` και ${names.length - 5} ακόμα` : '';
  return `${head}: ${joined(names.slice(0, 5))}${more}.`;
}
