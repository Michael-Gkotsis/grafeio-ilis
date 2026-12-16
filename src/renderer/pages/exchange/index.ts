// Public API of pages/exchange: the «Ανταλλαγή» screen (packages between the offices of a tree).
// Import from here only (the architecture test rejects deep imports from other layers).
export { ExchangeScreen } from './ui/ExchangeScreen';
export { OrdersDialog } from './ui/OrdersDialog';
export { exchangeLines, gotText, takeResult, type ExLine, type Got, type TakeResult } from './model/view';
export { childCells, folderNote, parentCells, type Cells, type Chip, type ExCell } from './model/cells';
export {
  DESK_SENTENCE,
  NEED_FULL_TEXT,
  deskNeedsFull,
  deskRowsOf,
  deskTakeLines,
  folderReason,
  stampText,
  waitText,
  type DeskRowView,
} from './model/deskView';
