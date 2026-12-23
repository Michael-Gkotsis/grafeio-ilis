// What a line of the column list can do.
//
// Purpose: `useColActions(m, query)` = which columns are ticked and the changes of one column or family.
// Does NOT: draw.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { MAX_COLS } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { addCol, addFamily, dropCol, dropFamily, moveCol } from '../../model/edit';
import type { TableviewModel } from '../../model/useTableview';

/** The changes of the column list, for one draw. */
export function useColActions(m: TableviewModel, query: string) {
  const { state } = useStore();
  const { cols } = m.def;
  const full = cols.length >= MAX_COLS;
  return {
    query: query.trim(),
    count: m.def.count,
    cols,
    /** A box that cannot change: the last column, or a column that would be one too many. */
    closed: (id: string) => (cols.includes(id) ? cols.length <= 1 : full),
    toggle: (id: string, on: boolean) => m.setup.change((d) => (on ? addCol(state, d, id) : dropCol(d, id)), true),
    move: (id: string, by: -1 | 1) => m.setup.change((d) => moveCol(d, id, by), true),
    family: (family: string, on: boolean) =>
      m.setup.change((d) => (on ? addFamily(state, d, family, m.allOffices) : dropFamily(state, d, family)), true),
  };
}

/** What `useColActions` returns. */
export type ColActions = ReturnType<typeof useColActions>;
