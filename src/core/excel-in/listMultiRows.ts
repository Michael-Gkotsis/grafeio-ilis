// The people of a block of the old list mapping that is fed by MANY states, and the code of a state (PG.1, mockup C6).
//
// Purpose: `blockRows` = who goes into a state block on a day, each man once, in the order the user chose: the ONE function
//   the export (`planSvc`, through main/tplLists.ts), the trial step and the sample of the dialog all call. `stateCode` = the
//   code the app gives a state («ΝΟΣ», «Ε.Υ»).
// Does NOT: write a cell or read a file.
// Owner layer: core/excel-in (pure).
// Why: the rule is the one of the new «Χάρτης…» (`listRows` of cellMapLists.ts: the first state wins, the absence rule of PR 2.5),
//   so the old and the new mapping never disagree. A new file because listSvc.ts cannot import cellMapLists.ts (a cycle).
// Covering test: test/pg1-core.test.ts.
import type { ISODate } from '../lib/dates';
import type { Status } from '../model/status';
import type { AppState } from '../model/state';
import { codeOfStatus } from '../statuses/dayCode';
import { listKey, listRows, type ListRow } from './cellMapLists';
import { STATE_TARGETS } from './listSvc';
import { readMultiBlock } from './listMultiValue';

/** The list key (`listKey`) of a stored block value: the plain state for one state. */
function keyOfBlock(value: string): string {
  const many = readMultiBlock(value);
  return many
    ? listKey({
        state: many.states[0],
        more: many.states.slice(1),
        ...(many.mix ? { mix: true as const } : {}),
        ...(many.tag ? { tag: true as const } : {}),
      })
    : value;
}

/**
 * The people of the state block `value` (`st:NOS` or `multi:st:NOS+st:EY~mix`) on day `d`, in the order they are written. A
 * list of many states has `src` (the state that has the man) and `code` (his code, for the tag) on each row.
 */
export const blockRows = (s: AppState, d: ISODate, value: string): ListRow[] => listRows(s, d, keyOfBlock(value));

/** The code a state writes after the name (the code the app gives its status: «ΝΟΣ», «Ε.Υ»); '' for a source with no status. */
export function stateCode(state: string): string {
  const target = STATE_TARGETS.find((one) => one.value === state);
  const type = target && target.types !== 'abs' ? target.types[0] : null;
  return type ? codeOfStatus({ type, kind: '', note: '', from: '2000-01-01' } as unknown as Status) : '';
}
