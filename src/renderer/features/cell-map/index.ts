// Public API of the feature «Χάρτης…»: the template map of a services form, an Εξοδούχοι file or an ΗΚΑΙ form of
// another unit.
//
// Purpose: re-exports `CellMapDialog` (opened from Ρυθμίσεις › Αρχεία Excel › Έντυπα), `CellMapBody` (renders without a
//   dialog, for tests), the row actions of the form (`RowsBox`, `RowsNote`), the pure view logic of the draft, and the
//   same for the ΗΚΑΙ form (`HkMapDialog`, `HkMapBody`), and the box «Το αρχείο άλλαξε» of both (`MovedBox` and its
//   pure helpers), and «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ (`GrowBox`, `GrowNote`, `CopyBtn` and its words).
// Does NOT: hold code.
// Owner layer: renderer/features/cell-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/cell-map-screen.test.ts, test/cell-map-rows.test.ts,
//   test/cell-map-hk-screen.test.ts, test/cell-map-moved-screen.test.ts, test/cell-map-grow-screen.test.ts,
//   test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts, test/cell-map-back.test.ts.
export { CellMapDialog, type CellMapDialogProps } from './ui/CellMapDialog';
export { CellMapBody, type BodyProps } from './ui/CellMapBody';
export { SheetPic, type SheetPicProps } from './ui/SheetPic';
export { RowsBox, RowsNote } from './ui/RowsBox';
export { opsText, type RowsProps } from './model/rows';
export { whyNotReady, type Draft, type MapTab, type Show, type Zoom } from './model/draft';
export { HkMapDialog, type HkMapDialogProps } from './ui/HkMapDialog';
export { HkMapBody, type HkBodyProps } from './ui/HkMapBody';
export { MovedBox } from './ui/MovedBox';
export { CopyBtn, GrowBox, GrowNote, type GrowBoxProps } from './ui/GrowBox';
export { growOps, growText, type GrowProps } from './model/grow';
export { MOVED_LATER, MOVED_WHY, movedWhy, newCells, wasMarks, type MovedProps } from './model/moved';
