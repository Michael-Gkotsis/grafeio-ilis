// What a line of the column list can do.
//
// Purpose: `useColActions(hand, query)` = which columns are ticked and the changes of one column or family.
// Does NOT: draw.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { type ColText, MAX_COLS, textsOf } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { addCol, addFamily, dropCol, dropFamily, moveCol } from '../../model/edit';
import type { Hand } from '../../model/hand';

/** The changes of the column list, for one draw. */
export function useColActions(hand: Hand, query: string, moves = false) {
  const { state } = useStore();
  const { cols } = hand.def;
  const full = cols.length >= MAX_COLS;
  let made: ColText[] | undefined;
  return {
    /** The words of all columns, made once for one draw: a long list, and each ticked column needs it. */
    texts: () => (made ??= textsOf(state, hand.def)),
    query: query.trim(),
    count: hand.def.count,
    hand,
    /** ▲ ▼ are shown: only the list of the columns of the table has them. */
    moves,
    cols,
    /** A box that cannot change: the last column, or a column that would be one too many. */
    closed: (id: string) => (cols.includes(id) ? cols.length <= 1 : full),
    toggle: (id: string, on: boolean) => hand.change((d) => (on ? addCol(state, d, id) : dropCol(d, id)), true),
    move: (id: string, by: -1 | 1) => hand.change((d) => moveCol(d, id, by), true),
    family: (family: string, on: boolean) =>
      hand.change((d) => (on ? addFamily(state, d, family, hand.allOffices) : dropFamily(state, d, family)), true),
  };
}

/** What `useColActions` returns. */
export type ColActions = ReturnType<typeof useColActions>;
