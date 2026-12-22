// The shape of a table of «Αναλύσεις» that sits inside a form of «Έντυπα», with no code but one number.
//
// Purpose: `AnaTable` (a name, the table and the period counted from the day of the paper), `AnaWhat`, `ANA_NAME_MAX`.
//   A table of the page «Αναλύσεις» (`t: 'table'`) keeps its own period in `def`; `per` is then not used.
// Does NOT: read, make or run a table (anaTable.ts, anaGrid.ts).
// Owner layer: core/analytics (pure). Why: `Report` (core/model/reportTypes.ts) holds one in the settings, so the type must not
//   import the sources or the engine (that would be an import loop through `Settings`).
// Covering test: test/analytics-paper.test.ts.
import type { TableDef } from '../tableview/types';
import type { AnaPer } from './anaPer';
import type { PeopleDef } from './peopleTypes';
import type { Query } from './types';

/** What the table is: a «Πίνακας ατόμων», the table view of the answer of a question, or a table of «Αναλύσεις». */
export type AnaWhat = { t: 'people'; def: PeopleDef } | { t: 'answer'; q: Query } | { t: 'table'; def: TableDef };
/** The kept table. `v` is the version of the shape (1). */
export interface AnaTable {
  v: 1;
  name: string;
  per: AnaPer;
  what: AnaWhat;
}
/** The longest name of a table. */
export const ANA_NAME_MAX = 60;
