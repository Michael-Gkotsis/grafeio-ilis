// «Επιστροφή…» of one secondment from outside the tab «Κινήσεις».
// Purpose: `ReturnDialog` opens the same window the row of «Κινήσεις» opens: `MoveDialog` for a move that keeps him in the
//   strength, else `EndMoveDialog`.
// Does NOT: add a command or decide which rows have the button (pages/ends).
// Owner layer: renderer/widgets/moves-list. Why: ΦΕΚ proposal 12: «Λήξεις» offers the return when the limit is reached.
// @decision Michael 23/12.
// Covering test: test/away-limits-ui.test.ts.
import { isUnit } from '../../../../shared/mode';
import { rkShort } from '../../../entities/person';
import { MoveDialog } from '../../../features/unit-moves';
import { useStore } from '../../../shared/model';
import { moveItems } from '../model/view';
import { EndMoveDialog } from './MoveDialogs';

/**
 * The return window of the status `id` of the man `pid`; nothing when the status is not running.
 * @param id - the APS status
 */
export function ReturnDialog({ pid, id, onClose }: { pid: number; id: string; onClose: () => void }) {
  const { state, today } = useStore();
  const p = state.people.find((x) => x.id === pid);
  const item = moveItems(state, today).find((x) => x.sid === id);
  if (!p || !item?.back) return null;
  // a company has no move window (`addMove` is unit mode only)
  if (item.back === 'move' && isUnit(state.settings)) return <MoveDialog p={p} onClose={onClose} />;
  return <EndMoveDialog name={rkShort(p)} item={item} onClose={onClose} />;
}
