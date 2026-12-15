// «Νέα ΕΣΣΟ…» step «Ποιοι μένουν;»: the rooms, the ticks and the search, as pure functions (PR 2.2, P-245).
// Purpose: `stayRooms` (the soldiers in strength by room, filtered by the search), `roomTick` (how many of a room are
//   ticked), `toggleRoom`, `toggleMan`, `stayArgs` (the ids the start sends) and the words of the step.
// Does NOT: draw anything, call `window.api` or decide what a man keeps (core/esso/stayers.ts).
// Owner layer: renderer/pages/settings. Why: the rules of the ticks are tested without a render.
// Covering test: test/pr22-esso-stay.test.ts.
import type { Person } from '../../../../core/model/person';
import { roomName, roomSearch, type RoomsIn } from '../../../../core/model/roomNames';
import { normGreek as norm } from '../../../../core/lib/text';

/** One room of the list: all its soldiers (`ids`) and those that match the search (`shown`). */
export interface StayRoom {
  room: number | null;
  /** «Θ7», or «Χωρίς θάλαμο». */
  label: string;
  ids: number[];
  shown: Person[];
}

/** The name of a room in the list. */
export const roomLabel = (room: number | null, st?: RoomsIn): string =>
  room == null ? 'Χωρίς θάλαμο' : roomName(st, room);

const fullName = (p: Person, st?: RoomsIn) => norm([p.last, p.first, p.father, p.asm, roomSearch(st, p.room)].join(' '));

/**
 * The soldiers in strength by room (rooms in number order, «Χωρίς θάλαμο» last, men by name).
 * @param query the search; empty = everybody; it matches the name, the father's name, the ΑΣΜ and the room
 */
export function stayRooms(people: Person[], query: string, st?: RoomsIn): StayRoom[] {
  const q = norm(query);
  const byRoom = new Map<number | null, Person[]>();
  for (const p of people.filter((x) => x.active)) byRoom.set(p.room, [...(byRoom.get(p.room) || []), p]);
  return [...byRoom]
    .sort(([a], [b]) => (a == null ? 1 : b == null ? -1 : a - b))
    .map(([room, list]) => {
      const sorted = [...list].sort((a, b) => (a.last + a.first).localeCompare(b.last + b.first, 'el'));
      return {
        room,
        label: roomLabel(room, st),
        ids: sorted.map((p) => p.id),
        shown: q ? sorted.filter((p) => fullName(p, st).includes(q)) : sorted,
      };
    })
    .filter((r) => r.shown.length);
}

/** How a room is ticked: every man, some, or nobody. */
export function roomTick(r: Pick<StayRoom, 'ids'>, stay: ReadonlySet<number>): 'all' | 'some' | 'none' {
  const n = r.ids.filter((id) => stay.has(id)).length;
  return n === 0 ? 'none' : n === r.ids.length ? 'all' : 'some';
}

/** «Όλος ο θάλαμος»: a full room is unticked, any other is ticked whole. Only the men that match the search count. */
export function toggleRoom(stay: ReadonlySet<number>, r: StayRoom): Set<number> {
  const ids = r.shown.map((p) => p.id);
  const all = ids.every((id) => stay.has(id));
  const next = new Set(stay);
  for (const id of ids) {
    if (all) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** One man ticked or unticked. */
export function toggleMan(stay: ReadonlySet<number>, id: number): Set<number> {
  const next = new Set(stay);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** What goes into the start request: nothing when nobody stays (the request stays as it was). */
export const stayArgs = (stay: ReadonlySet<number>): { stay: number[] } | Record<string, never> =>
  stay.size ? { stay: [...stay].sort((a, b) => a - b) } : {};

/** «Μένουν 61 με ό,τι έχουν» (the green box of the step). */
export const stayTitle = (n: number): string => (n === 0 ? 'Δεν μένει κανείς' : 'Μένουν ' + n + ' με ό,τι έχουν');
