// Public API of the page «Αναλύσεις»: one configurable table and the views the user saves.
//
// Purpose: `TableviewScreen`, what app/loaders.ts lazy-loads for the screen id `analyses`; `TodayCards` and
//   `TodayOneCard` and `TodayViewsDialog`, what app/TodayAnalyses.tsx lazy-loads for «Σήμερα».
// Does NOT: compute a number (core/tableview does, in the worker) or store anything.
// Owner layer: renderer/pages/tableview.
export { colFn, defShown, viewShown, withClosed } from './model/shownCols';
export { TableviewScreen } from './ui/TableviewScreen';
export { TodayCards, TodayOneCard } from './ui/today/TodayCards';
export { TodayViewsDialog } from './ui/today/TodayViewsDialog';
