// The room part of a person row in the Ctrl+K search (PR 3.2, P-134 a).
// Purpose: `roomPart(p, st)` gives « · Θ3» (or the own name of the room) so two men with one name can be told apart.
// Does NOT: draw the row (CommandPalette.tsx) or search (usePaletteItems.ts).
// Owner layer: renderer/app. Why: the row showed the platoon only, and namesakes are often in the same platoon.
// Covering test: test/pr32-search.test.ts.
import type { Person } from '../../core/model/person';
import { roomWord, roomsOn, type RoomsIn } from '../../core/model/roomNames';

/**
 * @param p - the person of the row
 * @param st - settings (room names); a unit with no rooms shows nothing
 * @returns «` · Θ3`» or the own room name, '' for a man with no room or a unit with no rooms
 */
export const roomPart = (p: Pick<Person, 'room'>, st: RoomsIn): string =>
  p.room != null && roomsOn(st) ? ' · ' + roomWord(st, p.room) : '';
