// Public API of the feature «Χάρτης…»: the template map of a services form of another unit.
//
// Purpose: re-exports `CellMapDialog` (opened from Ρυθμίσεις › Αρχεία Excel › Έντυπα), `CellMapBody` (renders without a
//   dialog, for tests), the row actions of the form (`RowsBox`, `RowsNote`) and the pure view logic of the draft.
// Does NOT: hold code.
// Owner layer: renderer/features/cell-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/cell-map-screen.test.ts, test/cell-map-rows.test.ts.
export { CellMapDialog, type CellMapDialogProps } from './ui/CellMapDialog';
export { CellMapBody, type BodyProps } from './ui/CellMapBody';
export { SheetPic, type SheetPicProps } from './ui/SheetPic';
export { RowsBox, RowsNote } from './ui/RowsBox';
export { opsText, type RowsProps } from './model/rows';
export { whyNotReady, type Draft, type MapTab, type Show, type Zoom } from './model/draft';
