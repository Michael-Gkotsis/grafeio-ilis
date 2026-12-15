// Room words: the ONE place that turns a room number into the word people read («Θ4» or the unit's own name).
//
// Purpose: `roomName`, `roomWord`, `roomsOn`, `roomSearch`, `roomList`, `roomCell`, `roomNamesFor`, `beyondRooms`, and (PB.1a, moved here from
//   pages/settings/model/roomsView.ts, which re-exports them) the list edits `fitNames`, `cleanName`, `namesProblem`.
// Does NOT: change `Person.room` (it stays a number, null = no room) or read anything but the room settings.
// Owner layer: core/model (no fs, no Electron, no React). Imports only rooms.ts, so person.ts can use it.
// Why (PR 2.29, Michael M-24): a unit may have 0 rooms, or rooms with own names («ΘΑΛΑΜΟΣ Α»). No screen or paper
//   writes «Θ» + number by itself any more; they all ask this file.
// @decision Michael M-24: names are the OPTIONAL list `RoomSettings.names` (index = room - 1; '' = «Θ4» as always).
//   An older version ignores it and shows «Θ4»; its room list is empty with `n: 0` and never crashes.
// Covering test: test/pr229-room-names.test.ts.
import { upper } from '../lib/text';
import { DEFAULT_ROOMS, type RoomSettings } from './rooms';

/** What these functions read of the settings. */
export type RoomsIn = { rooms?: RoomSettings } | null | undefined;

const cfgOf = (st: RoomsIn): RoomSettings => st?.rooms || DEFAULT_ROOMS;

/** True when the unit has rooms (`n` above 0). With 0 rooms the room field, filters and room papers stay away. */
export const roomsOn = (st: RoomsIn): boolean => cfgOf(st).n > 0;

/** The own name of room `n` (1..count) trimmed, or '' when it has none (or the room does not exist). */
export function ownRoomName(st: RoomsIn, n: number): string {
  const c = cfgOf(st);
  if (!(n >= 1 && n <= c.n)) return '';
  return String(c.names?.[n - 1] ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

/** «Θ4», or the own name of room 4 as the user typed it. */
export const roomName = (st: RoomsIn, n: number): string => ownRoomName(st, n) || 'Θ' + n;

/** «Θάλαμος 4», or the own name (filters and lists that say the long word). */
export const roomLong = (st: RoomsIn, n: number): string => ownRoomName(st, n) || 'Θάλαμος ' + n;

/** The room of a person as a word: `roomName`, or `none` («—») for a person without a room. */
export const roomWord = (st: RoomsIn, room: number | null | undefined, none = '—'): string =>
  room == null ? none : roomName(st, room);

/** Text a search matches: «Θ4» AND the own name, so both find the person. '' for no room. */
export const roomSearch = (st: RoomsIn, room: number | null | undefined): string =>
  room == null ? '' : ownRoomName(st, room) ? 'Θ' + room + ' ' + ownRoomName(st, room) : 'Θ' + room;

/** «1, 2» with the own names where the rooms have them (the tip of a platoon: «Θάλαμοι 1, 2»). */
export const roomNums = (st: RoomsIn, rooms: number[]): string =>
  rooms.map((n) => ownRoomName(st, n) || String(n)).join(', ');

/** «Θ1, Θ2» (own names where the rooms have them). */
export const roomList = (st: RoomsIn, rooms: number[]): string => rooms.map((n) => roomName(st, n)).join(', ');

/**
 * What a paper writes in a room column. Rooms as they are today: the number (so every paper stays byte-identical).
 * An own name: the name in capitals (`upper`). 0 rooms: nothing. No room: nothing.
 */
export function roomCell(st: RoomsIn, room: number | null | undefined): number | string {
  if (room == null || !roomsOn(st)) return '';
  const own = ownRoomName(st, room);
  return own ? upper(own) : room;
}

/** The same for papers that write the word («Θ4», as the Ημερολόγιο μήνα does): '' with 0 rooms or no room. */
export function roomPaperWord(st: RoomsIn, room: number | null | undefined): string {
  if (room == null || !roomsOn(st)) return '';
  const own = ownRoomName(st, room);
  return own ? upper(own) : 'Θ' + room;
}

/** The names list for rooms 1..n as the card edits it ('' = no own name). */
export const roomNamesFor = (st: RoomsIn): string[] =>
  Array.from({ length: cfgOf(st).n }, (_, i) => String(cfgOf(st).names?.[i] ?? ''));

/** People in service whose room is above the room count (or any room, with 0 rooms): they keep it in the data. */
export const beyondRooms = <P extends { active: boolean; room: number | null }>(people: P[], n: number): P[] =>
  people.filter((p) => p.active && p.room != null && p.room > n);

/** The names list for `n` rooms: kept names, '' for new rooms, cut for removed ones. */
export const fitNames = (names: string[], n: number): string[] => Array.from({ length: n }, (_, i) => names[i] ?? '');

/** One name as it is stored: trimmed, inner blanks collapsed. */
export const cleanName = (x: string): string => x.trim().replace(/\s+/g, ' ');

/** Why the names cannot be saved (two rooms with the same name, or a name that is another room's «Θ3»), or `null`. */
export function namesProblem(names: string[]): string | null {
  const own = names.map(cleanName);
  const key = (x: string) => x.toLocaleUpperCase('el');
  const dup = own.find((x, i) => x && own.findIndex((y) => key(y) === key(x)) !== i);
  if (dup) return 'Δύο θάλαμοι λέγονται «' + dup + '».';
  const clash = own.find((x, i) => x && /^Θ\d+$/i.test(x) && key(x) !== 'Θ' + (i + 1));
  return clash ? 'Το όνομα «' + clash + '» είναι το όνομα άλλου θαλάμου.' : null;
}
