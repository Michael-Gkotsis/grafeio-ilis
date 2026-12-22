// The public API of the own columns.
//
// Purpose: what the table engine, the main process, the browser mock and the screen may use.
// Does NOT: hold logic.
// Owner layer: core/tableview/own (pure).
export * from './types';
export { colsIn, holds } from './walk';
export { readOwn, termError } from './read';
export { ownPlan, withoutOwn, type OwnPlan } from './plan';
export { ownError, ownText, termCols } from './fit';
export { COMPARE_TEXT, formulaWords, SIGN_TEXT, SPECIAL_TEXT, workWords } from './words';
export { toTerm, toToks, type TermResult } from './tokens';
export { checkedPlan } from './checked';
