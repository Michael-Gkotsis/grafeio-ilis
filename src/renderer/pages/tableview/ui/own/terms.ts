// What a formula can name: the shapes shared by `FormulaLine` and its `ColPicker` (apart, so they import no cycle).
//
// Purpose: `FormulaTerm`, `RowWords`. Does NOT: hold any logic. Owner layer: renderer/pages/tableview.
// Covering test: test/architecture.test.ts (no import cycle).
import type { ColText } from '../../../../../core/tableview';

/** What the list of «+ Στήλη…» shows: an id, a name and the title of its group ('' = none). */
export type FormulaTerm = Pick<ColText, 'id' | 'name' | 'section'>;

/** The words of the key and the search when the formula names rows, not columns. */
export interface RowWords {
  add: string;
  find: string;
  none: string;
}
