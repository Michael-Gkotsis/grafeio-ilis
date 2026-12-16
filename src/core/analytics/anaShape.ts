// The shape of a table of «Αναλύσεις» that sits inside a form of «Έντυπα», with no code but one number.
//
// Purpose: `AnaTable` (a name, the table and the period counted from the day of the paper), `AnaWhat`, `ANA_NAME_MAX`.
// Does NOT: read, make or run a table (anaTable.ts, anaGrid.ts).
// Owner layer: core/analytics (pure). Why: `Report` (core/model/reportTypes.ts) holds one in the settings, so the type must not
//   import the sources or the engine (that would be an import loop through `Settings`).
// Covering test: test/analytics-paper.test.ts.
import type { AnaPer } from './anaPer';
import type { PeopleDef } from './peopleTypes';
import type { Query } from './types';

/** What the table is: the «Πίνακας ατόμων» of a page, or the table view of the answer of a question. */
export type AnaWhat = { t: 'people'; def: PeopleDef } | { t: 'answer'; q: Query };
/** The kept table. `v` is the version of the shape (1). */
export interface AnaTable {
  v: 1;
  name: string;
  per: AnaPer;
  what: AnaWhat;
}
/** The longest name of a table. */
export const ANA_NAME_MAX = 60;
