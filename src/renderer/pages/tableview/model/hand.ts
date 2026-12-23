// The table in the hands of a setup part: its definition and the few ways to change it.
//
// Purpose: `Hand` = what the four parts of the left panel («Ποιους», «Τι», «Πότε», «Εμφάνιση») take; `handOf(m, shown)`.
// Does NOT: draw, keep state or know about the page around the parts (a guide can give them another hand).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import type { PeriodSpec, RowSpec, TableDef } from '../../../../core/tableview';
import type { PageView } from './savedViews';
import type { TableviewModel } from './useTableview';
import type { Shown } from './useTable';
import type { Change } from './useSetup';

/** The table and the ways to change it. */
export interface Hand {
  def: TableDef;
  /** The table of «Όλη η Μονάδα». */
  allOffices: boolean;
  /** The answer on the screen; null while it is asked. */
  shown: Shown | null;
  /** The views of the office: their own columns can be used here too. */
  views: readonly PageView[];
  change: (fn: Change, hand?: boolean) => void;
  setRow: (row: RowSpec) => void;
  setPeriod: (spec: PeriodSpec) => void;
  /** The guide: nothing is chosen yet, so no button is pressed. */
  unset?: boolean;
  /** The guide of an office with offices below: the first choice is the offices, not «Όλο το γραφείο». */
  offices?: boolean;
  /** The guide: a choice that cannot be made is not drawn, where the panel closes it with the reason. */
  guide?: boolean;
}

/** The hand of the page. */
export const handOf = (m: TableviewModel, shown: Shown | null): Hand => ({
  def: m.def,
  allOffices: m.allOffices,
  shown,
  views: m.views.list,
  change: m.setup.change,
  setRow: m.setup.setRow,
  setPeriod: m.setPeriod,
});
