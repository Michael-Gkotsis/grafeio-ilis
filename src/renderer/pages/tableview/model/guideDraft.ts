// The table of the guide «Νέα προβολή»: how each choice changes it, and the name it proposes.
//
// Purpose: `START_DRAFT`, `pickRow`, `guideName`, `freeViewName`.
// Does NOT: ask for the table (model/useTable.ts), keep state (model/useGuide.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: until the user ticks a column, another kind of line brings its own start columns; after it, his columns stay.
// Covering test: test/tableview-guide.test.ts.
import { VIEW_NAME_MAX, viewNameProblem, type SavedView } from '../../../../core/tableview/savedView';
import type { RowSpec, TableDef } from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { rowWords } from './barWords';
import { setCount } from './countEdit';
import { colOf, setRow } from './edit';
import { GROUP_MANY } from './grid';
import { newDef } from './newView';
import type { OfficeWords } from './officeWords';

/** The table of the guide and what the user did with it. */
export interface GuideDraft {
  def: TableDef;
  /** A kind of line is chosen: before that no table is asked and no button is pressed. */
  picked: boolean;
  /** The user ticked or made a column, so his columns are never replaced. */
  touched: boolean;
  /** The user chose a period, so it stays with another kind of line. */
  timed: boolean;
}

/** Nothing chosen: the table below is never asked. */
export const START_DRAFT: GuideDraft = {
  def: { v: 1, row: { by: 'office' }, cols: ['str.total'], period: { k: 'today' } },
  picked: false,
  touched: false,
  timed: false,
};

/** A choice of «Ποιους». */
export function pickRow(s: AppState, d: GuideDraft, row: RowSpec, allOffices: boolean): GuideDraft {
  if (d.picked && d.touched) return { ...d, def: setRow(s, d.def, row) };
  const fresh = newDef(s, row, allOffices);
  const next: TableDef = {
    ...fresh,
    ...(d.timed && { period: d.def.period }),
    ...(d.def.turned && { turned: true as const }),
  };
  return { ...d, picked: true, def: d.def.count ? setCount(s, next, d.def.count) : next };
}

/** «Λόχοι: Δύναμη, Αποσπασμένοι»: the lines and the first two columns. */
export function guideName(s: AppState, def: TableDef, allOffices: boolean, office: OfficeWords): string {
  const cols = def.cols.slice(0, 2).flatMap((id) => colOf(s, def, id)?.name ?? []);
  const lines = def.row.by === 'group' ? GROUP_MANY[def.row.key] : rowWords(def, allOffices, s, office);
  return (lines + ': ' + cols.join(', ')).slice(0, VIEW_NAME_MAX).trim();
}

/** `name`, or `name 2`, `name 3`… while a view of this desk has it. */
export function freeViewName(name: string, mine: readonly SavedView[], desk: string): string {
  if (!viewNameProblem(name, mine, desk)) return name;
  for (let n = 2; n < 100; n++) {
    const end = ' ' + n;
    const next = name.slice(0, VIEW_NAME_MAX - end.length).trim() + end;
    if (!viewNameProblem(next, mine, desk)) return next;
  }
  return name;
}
