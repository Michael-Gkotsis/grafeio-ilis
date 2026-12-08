// Public API of the mapping feature «Αντιστοίχιση…» of the duty check of another unit.
//
// Purpose: re-exports `DutyMapDialog` (opened from Ρυθμίσεις › Αρχεία Excel) and `DutyMapBody` (renders without a dialog, for tests).
// Does NOT: hold code.
// Owner layer: renderer/features/duty-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/duty-unit-grid.test.ts.
export { DutyMapDialog, type DutyMapDialogProps } from './ui/DutyMapDialog';
export { DutyMapBody, type BodyProps } from './ui/DutyMapBody';
export type { DutyBook } from './model/useDutyMap';
export type { Step } from './model/dutyNow';
