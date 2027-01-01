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
/** A table of records on a form; `n` = only the first n rows. */
export interface RecDef {
  v: 1;
  of: RecOf;
  period: PeriodSpec;
  who?: Cond[][];
  sort?: TableDef['sort'];
  then?: TableDef['then'];
  n?: number;
}
