// Public API of pages/exchange: the «Ανταλλαγή» screen (packages between the offices of a tree).
// Import from here only (the architecture test rejects deep imports from other layers).
export { ExchangeScreen } from './ui/ExchangeScreen';
export { exchangeLines, gotText, takeResult, type ExLine, type Got, type TakeResult } from './model/view';
export { childCells, folderNote, parentCells, type Cells, type Chip, type ExCell } from './model/cells';
