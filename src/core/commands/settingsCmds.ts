// The shapes of the commands `setSettings` and `switchUnitKind`, parts of the `Command` union in types.ts.
//
// Purpose: `SettingsCmd` = a patch of the settings (`setSettings`) or the switch Ίλη ↔ Λόχος with the texts of the old unit
//   (`switchUnitKind`, PR 2.24), kept apart so types.ts stays under 400 lines.
// Does NOT: contain any logic or runtime code; it is types only. The handlers are in handlers/ (`handleSwitchUnitKind` in
//   handlers/unitKind.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: `setSettings` moved verbatim out of types.ts (the file-size ratchet, rule 6); its `t` value and shape are unchanged,
//   so the undo patches and the IPC messages keep the same shapes. `switchUnitKind` is new and additive.
// Covering tests: test/pr224-unit-kind.test.ts (type-checked through `npm run typecheck`).
import type { Settings, UnitKind } from '../model/settings';

/** A patch of the settings, or the switch of the unit kind (`all` = change the texts of the old unit too). */
export type SettingsCmd =
  | { t: 'setSettings'; settings: Partial<Settings>; text: string }
  | { t: 'switchUnitKind'; kind: UnitKind; all: boolean; settings?: Partial<Settings> };
