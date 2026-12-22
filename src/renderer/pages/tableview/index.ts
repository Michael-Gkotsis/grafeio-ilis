// Public API of the page «Αναλύσεις»: one configurable table with eight ready views.
//
// Purpose: `TableviewScreen`, what app/loaders.ts lazy-loads for the screen id `analyses`.
// Does NOT: compute a number (core/tableview does, in the worker) or store anything.
// Owner layer: renderer/pages/tableview.
export { TableviewScreen } from './ui/TableviewScreen';
