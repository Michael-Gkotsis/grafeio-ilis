// «Δικά μου πεδία» in the list of the στελέχη: the choices of the filter and the table with own columns.
//
// Purpose: `useCadreOwn` (filter groups, the chosen columns, the class and styles of the table) and `gridOwn`.
// Does NOT: filter (view.ts `filterRows`), choose the columns (features/own-find) or draw (ui/CadreOwn.tsx).
// Owner layer: renderer/pages/cadre. Why: with no own column the table is the one of legacy.css, byte for byte; with
//   some, the narrow rule of `.cadre-tbl` (a fixed `!important` grid) cannot hold them, so the grid is made here.
// Covering test: test/own-fields-find-ui.test.ts.
import { useMemo, type CSSProperties } from 'react';
import { ownFilterGroups } from '../../../../core/people/ownFilter';
import { useOwnCols } from '../../../features/own-find';
import { useStore } from '../../../shared/model';
import { GRID, GRID_ALL_NARROW } from './view';

/** The track of one own column. */
const OWN_TRACK = 'minmax(90px,1fr)';
/** Own columns go after «Θέση», the ninth track of every cadre grid. */
const AFTER_ROLE = 9;

/** The grid with `n` own columns after «Θέση», and the width below which the table scrolls sideways. */
export function gridOwn(base: string, n: number): { grid: string; minWidth: number } {
  const tracks = base.split(' ');
  const all = [...tracks.slice(0, AFTER_ROLE), ...Array<string>(n).fill(OWN_TRACK), ...tracks.slice(AFTER_ROLE)];
  const px = (t: string) => Number(t.match(/\d+(?=px)/)?.[0] ?? 0);
  return { grid: all.join(' '), minWidth: all.reduce((sum, t) => sum + px(t), 18) };
}

/**
 * @param leaveGrid - the grid of the table with its leave columns (useLeaveCols)
 * @param withOffice - «Όλη η Μονάδα»: no own fields exist there
 */
export function useCadreOwn(leaveGrid: string, withOffice: boolean) {
  const { state } = useStore();
  const own = useOwnCols('c');
  const groups = useMemo(
    () =>
      ownFilterGroups(
        own.fields,
        state.cadreList.flatMap((c) => (c.active ? ['c:' + c.id] : [])),
      ),
    [own.fields, state.cadreList],
  );
  const table = tableOf(leaveGrid, withOffice, own.cols.length);
  return { ...own, groups, table };
}

/**
 * The class and styles of the table. With no own column: as before. With some, the grid goes in CSS variables, so the
 * `.cadre-own` rules of legacy.css can take the narrow one below 1280px (the leave columns are hidden there).
 */
function tableOf(leaveGrid: string, withOffice: boolean, n: number) {
  if (!n) return { cls: 'cadre-tbl', style: undefined, row: { gridTemplateColumns: leaveGrid } };
  const wide = gridOwn(leaveGrid, n);
  const narrow = gridOwn(withOffice ? GRID_ALL_NARROW : GRID, n);
  const style = {
    '--own-grid': wide.grid,
    '--own-min': wide.minWidth + 'px',
    '--own-grid-narrow': narrow.grid,
    '--own-min-narrow': narrow.minWidth + 'px',
  } as CSSProperties;
  return { cls: 'cadre-own', style, row: undefined };
}
