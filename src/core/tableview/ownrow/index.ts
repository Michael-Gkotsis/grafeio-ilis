// The public API of the own rows.
//
// Purpose: what the table engine, the main process and the screen may use.
// Does NOT: hold logic.
// Owner layer: core/tableview/ownrow (pure).
export * from './types';
export { readOwnRows } from './read';
export {
  OVERLAP_NOTE,
  rowCellText,
  rowKeyName,
  rowNames,
  rowTrial,
  rowWords,
  type RowTrialLine,
} from './words';
export { ownRowAsk, unionWho, type OwnRowAsk } from './who';
