// Handler: «Βάλ' τους σε θάλαμο…» for the soldiers whose room no longer exists (PR 2.29, Michael M-24).
//
// Purpose: `handleMoveRoom` (the command `moveRoom`): gives many soldiers one room (or none) with ONE undo.
// Does NOT: change the room settings (the card saves them with `setSettings` first) or touch a soldier who is not in `pids`.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: after «Πόσοι θάλαμοι» gets smaller (or 0), the men of a removed room keep the old number in the data until the
//   user decides where they go; one press moves all of them.
// Covering test: test/pr229-room-names.test.ts.
import { roomName } from '../../model/roomNames';
import { roomCfg } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/**
 * Handler of the command `moveRoom`: the men in `pids` go to room `room` (1…n of the settings), or to no room (`null`).
 * @see test/pr229-room-names.test.ts
 */
export function handleMoveRoom(s: AppState, c: CommandOf<'moveRoom'>): Result {
  if (!c.pids.length) throw new Error('Διάλεξε στρατιώτες');
  if (c.room != null && !(Number.isInteger(c.room) && c.room >= 1 && c.room <= roomCfg(s.settings).n))
    throw new Error('Αυτός ο θάλαμος δεν υπάρχει');
  const ids = new Set(c.pids);
  const known = s.people.filter((p) => ids.has(p.id));
  if (!known.length) throw new Error('Δεν βρέθηκε κανείς από τους στρατιώτες');
  const people = s.people.map((p) => (ids.has(p.id) ? { ...p, room: c.room } : p));
  return {
    state: { ...s, people },
    text:
      (c.room == null ? 'Χωρίς θάλαμο' : 'Θάλαμος ' + roomName(s.settings, c.room)) +
      ': ' +
      known.length +
      (known.length === 1 ? ' στρατιώτης' : ' στρατιώτες'),
    files: [],
  };
}
