// Handler of `firstSetup`: all the answers of the wizard «Πρώτο άνοιγμα» in one command = one undo.
//
// Purpose: `handleFirstSetup` runs the same handlers the settings use, one after the other on the same state: the
//   mode (`handleSetSettings`, so the unit-mode start rules hold), the unit kind with its words when it changed
//   (`handleSwitchUnitKind` with `all`), then the unit texts, the signers, the rooms, the functions (`hide`) and `setupDone` in one patch.
// Does NOT: write the level of the office (`data/org.json`, set by the renderer through the org IPC) or any Excel/Word
//   file. The own header of step 5 (PB.1b, `head`) goes into `settings.heads` / `headUse` in the same patch.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: PB.1a (Michael 15/12, mockups A1-A9): the first start must be undone with one «Αναίρεση».
// Covering test: test/pb1-first-start.test.ts.
import { HEAD_MAX, addHead } from '../../forms/docHead';
import { starAll } from '../../forms/headsAll';
import { isUnit } from '../../model/mode';
import { unitKindOf } from '../../model/unit';
import type { AppState } from '../../model/state';
import type { Settings } from '../../model/settings';
import type { CommandOf, Result } from '../types';
import { handleSetSettings } from './settings';
import { handleSwitchUnitKind } from './unitKind';

/** The own header of step 5 as a settings patch: appended, and first on the ticked papers. A full list adds nothing. */
function headPatch(st: Settings, h: NonNullable<CommandOf<'firstSetup'>['head']>): Partial<Settings> {
  if ((st.heads?.length || 0) >= HEAD_MAX) return {};
  const { heads, id } = addHead(st, h.name, h.z);
  return { heads, headUse: starAll({ heads, headUse: st.headUse }, h.forms, id) };
}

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
    ...(c.rooms && { rooms: c.rooms }),
    // ids of screens and tabs; anything else in the list is left out
    ...(c.hide && { hide: c.hide.filter((x) => typeof x === 'string' && x.length <= 40) }),
    unitSaved: true as const,
    setupDone: c.done,
    ...(c.head ? headPatch(state.settings, c.head) : {}),
  };
  state = handleSetSettings(state, { t: 'setSettings', settings: patch, text: 'πρώτο άνοιγμα' }).state;
  if (c.head) parts.push('επικεφαλίδα');
  if (c.hide) parts.push('λειτουργίες');
  if (c.rooms) parts.push(c.rooms.n ? c.rooms.n + ' θάλαμοι' : 'χωρίς θαλάμους');
  return { state, text: 'Πρώτο άνοιγμα: ' + parts.join(', '), files: [] };
}
