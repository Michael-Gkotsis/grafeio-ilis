// The types of a table of records on a form of «Έντυπα».
//
// Purpose: `RecOf` and `RecDef` (the field `rec` of a «Κενός πίνακας»).
// Does NOT: contain code; recShape.ts reads a stored value.
// Owner layer: core/reports (types only). Why: core/model names `RecDef`, and the reader imports the engine of
//   «Αναλύσεις», which imports core/model: in one file that is an import loop.
// Covering test: test/rec-forms.test.ts.
import type { Cond, PeriodSpec, TableDef, ThingKey } from '../tableview/types';

/** What the rows of the table are: soldiers, or the records of one thing. */
export type RecOf = 'soldier' | ThingKey;
/**
 * The offices the rows come from, for an office with offices below. `ids` missing = every office of the tree, also later
 * ones (the own office is its `org.self.id`); `each` = one sheet for each office, else one joined table.
 */
export interface RecOffices {
  ids?: string[];
  each?: true;
}
/**
 * A table of records on a form; `n` = only the first n rows. `v` is 2 exactly when `offices` is there: a version that
 * knows only `v: 1` then reads nothing and writes an empty table, not the own rows under a title of many offices.
 */
export interface RecDef {
  v: 1 | 2;
  offices?: RecOffices;
  of: RecOf;
  period: PeriodSpec;
  who?: Cond[][];
  sort?: TableDef['sort'];
  then?: TableDef['then'];
  n?: number;
}
