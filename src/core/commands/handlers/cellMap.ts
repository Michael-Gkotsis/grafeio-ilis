// Handlers: save and delete of a template map («Χάρτης προτύπου»).
//
// Purpose: `handleSetCellMap` for the command `setCellMap` (adds a map, or replaces the map with the same id; `drop`
//   takes other maps out in the same step) and
//   `handleDropCellMap` for `dropCellMap`. One undo step each.
// Does NOT: make a map (the screens do), read the template file or fill any file (main/shared/forms/cellFill.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: a map that cannot be read whole is never saved, so the export never meets half a map. Maps that this version
//   cannot read (saved by a newer one) stay in the settings as they are: users upgrade and go back in place.
// Covering test: test/cell-map.test.ts.
import type { AppState } from '../../model/state';
import type { StoredCellMap } from '../../model/cellMapStore';
import { cellMapsOf } from '../../excel-in/cellMap';
import { storedMap } from '../../excel-in/cellMapCombo';
import { storedMulti } from '../../excel-in/cellMapMulti';
import type { CommandOf, Result } from '../types';

const stored = (s: AppState): StoredCellMap[] => (Array.isArray(s.settings.cellMaps) ? s.settings.cellMaps : []);

/**
 * Handler of the command `setCellMap`. `drop` = ids of maps that leave in the same command: the maps of the earlier
 * forms of the same file, when the map of the new form is saved («Το αρχείο άλλαξε», main #596). One undo.
 * @throws Error when the map has a wrong shape (the caller shows the error)
 */
export function handleSetCellMap(s: AppState, c: CommandOf<'setCellMap'>): Result {
  const read = cellMapsOf({ cellMaps: [c.map] })[0];
  if (!read) throw new Error('Ο χάρτης του προτύπου δεν αποθηκεύεται (λάθος μορφή)');
  // a combination cell is saved with `part: 'combo'`, which an older version cannot read: it does not use the map
  // a list of many states is saved with `state: 'multi:<first>'` for the same reason (cellMapMulti.ts)
  const map = storedMulti(storedMap(read));
  const gone = new Set((Array.isArray(c.drop) ? c.drop : []).filter((id) => id !== map.id));
  const all = stored(s).filter((x) => !gone.has(x?.id));
  const at = all.findIndex((x) => x?.id === map.id);
  const cellMaps = at >= 0 ? all.map((x, i) => (i === at ? map : x)) : [...all, map];
  return { state: { ...s, settings: { ...s.settings, cellMaps } }, text: 'Πρότυπο εντύπου: ' + c.text, files: [] };
}

/** Handler of the command `dropCellMap`. A map that does not exist changes nothing (no history line). */
export function handleDropCellMap(s: AppState, c: CommandOf<'dropCellMap'>): Result {
  const all = stored(s);
  if (!all.some((x) => x?.id === c.id)) return { state: s, text: '', files: [] };
  const cellMaps = all.filter((x) => x?.id !== c.id);
  return { state: { ...s, settings: { ...s.settings, cellMaps } }, text: 'Πρότυπο εντύπου: ' + c.text, files: [] };
}
