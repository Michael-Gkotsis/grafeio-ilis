// The shapes of the answers of the structure change of the services list of ANOTHER unit (formEdit.ts).
// Purpose: `AddSvc` (a duty that goes into the form), `RestructureIn`, `Restructured` and `RestructureFail`.
// Does NOT: hold any code. Owner layer: main (architecture).
// Why: ported from main (src/main/formEdit.ts, #395, #419); split from formEdit.ts for the size limit of rule 6 (400 lines).
// Covering test: test/form-edit.test.ts.
import type { SheetModel } from '../core/excel-in/sheetModel';
import type { SvcSheet } from '../core/excel-in/unitLists';

/**
 * A duty of the app that goes into the form: `nums` numbers × `per` people each; `after` / `like` = keys «word#N»
 * (after: '' at the end, '^' at the start). `state`: a list of people in a state (`nums` = rows), with no numbers, shifts or hours.
 */
export interface AddSvc {
  value: string;
  label: string;
  nums: number;
  per: number;
  hours: string[];
  after: string;
  like: string;
  state?: boolean;
  /** The people of each number are rows one under the other, also when the file has no shift column (a block that is replaced). */
  stack?: boolean;
  /** `false` = no shift letters. */
  shifts?: boolean;
}
/** What to do: the keys of the blocks that go out and the duties that come in. */
export interface RestructureIn {
  remove: string[];
  add: AddSvc[];
}
/** The result of a restructure that worked. */
export interface Restructured {
  ok: true;
  data: Buffer;
  sheets: SheetModel[];
  sheet: SheetModel;
  det: SvcSheet;
  /** Old key of a block → its new key (the blocks that stayed). */
  keys: Record<string, string>;
  /** Value of a duty (blk:…) → key of its new block. */
  added: Record<string, string>;
  /** Row of the first file (from 0) → row of the new one (null: deleted). */
  rowMap: (r: number) => number | null;
  warnings: string[];
}
/** The structure was not changed; `warnings` say why. */
export interface RestructureFail {
  ok: false;
  warnings: string[];
}
