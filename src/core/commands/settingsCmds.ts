// The shapes of the commands `setSettings`, `switchUnitKind` and `firstSetup`, parts of the `Command` union in types.ts.
//
// Purpose: `SettingsCmd` = a patch of the settings (`setSettings`) or the switch Ίλη ↔ Λόχος with the texts of the old unit
//   (`switchUnitKind`, PR 2.24), kept apart so types.ts stays under 400 lines.
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in handlers/ (`handleSwitchUnitKind` in
//   handlers/unitKind.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: `setSettings` moved verbatim out of types.ts (the file-size ratchet, rule 6); its `t` value and shape are unchanged,
//   so the undo patches and the IPC messages keep the same shapes. `switchUnitKind` is new and additive.
// Covering tests: test/pr224-unit-kind.test.ts (type-checked through `npm run typecheck`).
import type { RoomSettings } from '../model/rooms';
import type { Settings, UnitKind } from '../model/settings';

/** A patch of the settings, or the switch of the unit kind (`all` = change the texts of the old unit too). */
export type SettingsCmd =
  | { t: 'setSettings'; settings: Partial<Settings>; text: string }
  | { t: 'switchUnitKind'; kind: UnitKind; all: boolean; settings?: Partial<Settings> }
  | FirstSetupCmd;

/**
 * Command `firstSetup` (PB.1a, the wizard «Πρώτο άνοιγμα»): every answer of the wizard as ONE change = one undo.
 * `mode` = «Λειτουργία»; `kind` = the unit kind (a changed kind swaps the old texts exactly as `switchUnitKind` with
 * `all` does); `unit`, `unitName`, `place` = the fields of «Μονάδα και έντυπα»; `commander` / `sergeant` = `settings.signers`
 * (an empty text leaves the saved signer alone); `rooms` = `settings.rooms` (`n: 0` = no rooms); `done` = the day
 * (yyyy-mm-dd) written to `settings.setupDone`. The level of the office is NOT here: it lives in `data/org.json`.
 */
export type FirstSetupCmd = {
  t: 'firstSetup';
  mode: 'centre' | 'unit';
  kind: UnitKind;
  unit: [string, string, string];
  unitName: string;
  place: string;
  commander: string;
  sergeant: string;
  rooms: RoomSettings;
  done: string;
};
