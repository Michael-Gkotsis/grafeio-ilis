// Public API of the mapping feature «Πρότυπο μονάδας»: the dialog and its body (the body renders without a dialog, for tests).
//
// Purpose: re-exports `TplMapDialog` (opened from Ρυθμίσεις › Αρχεία Excel › Έντυπα) and `TplMapBody`.
// Does NOT: hold code.
// Owner layer: renderer/features/tpl-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/tpl-map-screen.test.ts.
export { TplMapDialog, type TplMapDialogProps } from './ui/TplMapDialog';
export { TplMapBody, type BodyProps } from './ui/TplMapBody';
export { colNow, rowNow, type Step } from './model/tplNow';
