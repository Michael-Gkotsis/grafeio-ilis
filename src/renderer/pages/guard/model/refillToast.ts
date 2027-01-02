// The toast of «Ξαναγέμισε»: the sentences of the command, and its «Χωρίς άλλη επιλογή» lines as a list.
//
// Purpose: `refillToast`.
// Does NOT: run the command (useRuleBreaks.ts) or write the text (core/commands/handlers/refillBroken.ts).
// Owner layer: renderer/pages/guard.
// Covering test: test/refill-warn.test.ts.
import type { AppState } from '../../../../core/model/state';
import { postsOf } from '../../../../core/duty/posts';
import { dropWeaponWarns, fillToast, labelMap, splitFill } from '../../../entities/fill-warn';
import { dutyShows } from '../../../shared/lib/dutyShows';

/** The toast of the command text `cmdText`; `filled` = how many of the sent seats have a man now. */
export function refillToast(state: AppState, cmdText: string, filled: number) {
  const said = dutyShows(state.settings).weapons ? cmdText : dropWeaponWarns(cmdText);
  const { head, items } = splitFill(said);
  const plain = items.length ? head + '.' : head || 'Ξαναγέμισαν οι θέσεις.';
  return fillToast(plain, said, filled, labelMap(postsOf(state.settings)));
}
