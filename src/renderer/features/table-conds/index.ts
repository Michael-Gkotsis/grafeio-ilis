// The condition lines of a table: column, operator, value.
//
// Purpose: the public API of the slice.
// Does NOT: keep the lines; the page that shows them does.
// Owner layer: renderer/features. Why: «Αναλύσεις» and Έντυπα use the same lines.
// Covering tests: test/tableview-edit.test.ts, test/tableview-setup.test.ts.
export { ANY_GROUP, colOf, type Cols, MAX_CONDS, MAX_GROUPS, offered } from './model/cols';
export {
  BLANK,
  condWords,
  countConds,
  type Draft,
  draftsOf,
  type FilterKind,
  filterCols,
  menWords,
  type Op,
  opsFor,
  toConds,
  valuesOf,
} from './model/conds';
export { CondLine, type CondLineProps } from './ui/CondLine';
export { type SortDir, sortDirs } from './model/sortDirs';
