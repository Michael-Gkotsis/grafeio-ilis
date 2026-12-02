// Public API of the mapping feature «Αντιστοίχιση…» of the lists of another unit.
//
// Purpose: re-exports `ListMapDialog` (opened from Ρυθμίσεις › Αρχεία Excel › Έντυπα) and `ListMapBody` (renders without a
//   dialog, for tests).
// Does NOT: hold code.
// Owner layer: renderer/features/list-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/unit-lists.test.ts.
export { ListMapDialog, type ListMapDialogProps } from './ui/ListMapDialog';
export { ListMapBody, type BodyProps } from './ui/ListMapBody';
export { addsOf, missingOf, noEdits, nowOf, type Edits, type Step } from './model/listNow';
