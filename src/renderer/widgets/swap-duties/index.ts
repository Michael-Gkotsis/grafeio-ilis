// Public API of widgets/swap-duties: «Ανταλλαγή υπηρεσιών» (main #436), opened by the «Ημερολόγιο μήνα» and the Θέσεις.
// Import from here only (the architecture test rejects deep imports from other layers).
export { useSwapDuties, type SwapDuties } from './model/useSwapDuties';
export { SwapDialog, type SwapDialogProps } from './ui/SwapDialog';
export { cellOf as swapCellOf } from './model/view';
