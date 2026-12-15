// Handler of `firstSetup`: all the answers of the wizard «Πρώτο άνοιγμα» in one command = one undo.
//
// Purpose: `handleFirstSetup` runs the same handlers the settings use, one after the other on the same state: the
//   mode (`handleSetSettings`, so the unit-mode start rules hold), the unit kind with its words when it changed
//   (`handleSwitchUnitKind` with `all`), then the unit texts, the signers, the rooms and `setupDone` in one patch.
// Does NOT: write the level of the office (`data/org.json`, set by the renderer through the org IPC), the headers of
//   the papers or any Excel/Word file.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: PB.1a (Michael 15/12, mockups A1-A9): the first start must be undone with one «Αναίρεση».
// Covering test: test/pb1-first-start.test.ts.
import { isUnit } from '../../model/mode';
import { unitKindOf } from '../../model/unit';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';
import { handleSetSettings } from './settings';
import { handleSwitchUnitKind } from './unitKind';

/** Handler of the command `firstSetup`. */
export function handleFirstSetup(s: AppState, c: CommandOf<'firstSetup'>): Result {
  const parts: string[] = [];
  let state = s;
  if (isUnit(s.settings) !== (c.mode === 'unit')) {
    const text = c.mode === 'unit' ? 'λειτουργία μονάδας' : 'λειτουργία κέντρου εκπαίδευσης';
    state = handleSetSettings(state, { t: 'setSettings', settings: { mode: c.mode }, text }).state;
    parts.push(text);
  }
  if (unitKindOf(state.settings) !== c.kind) {
    const r = handleSwitchUnitKind(state, { t: 'switchUnitKind', kind: c.kind, all: true });
    state = r.state;
    parts.push(r.text);
  }
  const signers = {
    commander: c.commander.trim() || state.settings.signers?.commander || '',
    sergeant: c.sergeant.trim() || state.settings.signers?.sergeant || '',
  };
  const patch = {
    unit: c.unit,
    unitName: c.unitName,
    place: c.place,
    signers,
    rooms: c.rooms,
    unitSaved: true as const,
    setupDone: c.done,
  };
  state = handleSetSettings(state, { t: 'setSettings', settings: patch, text: 'πρώτο άνοιγμα' }).state;
  parts.push(c.rooms.n ? c.rooms.n + ' θάλαμοι' : 'χωρίς θαλάμους');
  return { state, text: 'Πρώτο άνοιγμα: ' + parts.join(', '), files: [] };
}
