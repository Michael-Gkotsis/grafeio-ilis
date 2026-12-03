// Public API of the mapping feature «Αντιστοίχιση…» of the roster of another unit.
//
// Purpose: re-exports `RosterMapDialog` (opened from Ρυθμίσεις › Αρχεία Excel) and `RosterMapBody` (renders without a dialog, for tests).
// Does NOT: hold code.
// Owner layer: renderer/features/roster-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/roster-unit.test.ts.
export { RosterMapDialog, type RosterMapDialogProps } from './ui/RosterMapDialog';
export { RosterMapBody, type BodyProps } from './ui/RosterMapBody';
export type { BookIn, Step } from './model/rosterNow';
