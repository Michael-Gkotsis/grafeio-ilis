// Public API of pages/reports: the parts of the «Έντυπα» screen that already live in the new structure.
// Import from here only (the architecture test rejects deep imports from other layers).
// The screen itself is still `screens/reports.ts` (htm): it takes these parts from here until it moves too, and then
// this file exports the screen and its dialogs only.
export { BandsPanel, type BandsPanelProps, type BoxItem } from './ui/BandsPanel';
export { EidChips, EkeChips } from './ui/EidChips';
export { ReligionChips } from './ui/ReligionChips';
export { RepHeadRow, layHead, type RepHeadRowProps } from './ui/RepHeadRow';
export { ValueTableEditor, alignSeg, type ValueTableEditorProps } from './ui/values/ValueTableEditor';
