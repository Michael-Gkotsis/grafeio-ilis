// «Ανταλλαγή υπηρεσιών» in the «Ημερολόγιο μήνα» (main #436, Michael 1/12, 7b): the switch next to the platoons.
// Purpose: `useCalSwap`: on/off, the first cell that was clicked (`first`), the click on a cell (`pick`; the second click
//   opens the dialog of widgets/swap-duties) and the `node` of that dialog.
// Does NOT: draw (ui/MonthCalView.tsx) or check the swap (core/duty/swapDuties.ts).
// Owner layer: renderer/pages/people. Why: while the switch is on, a click picks a cell instead of a span of days.
// Covering test: test/swap-duties-7b.test.ts.
import { useState } from 'react';
import type { CalModel } from '../../../../core/cadre/monthCal';
import type { SwapCell } from '../../../../core/duty/swapDuties';
import { useStore } from '../../../shared/model';
import { swapCellOf, useSwapDuties } from '../../../widgets/swap-duties';

/** The «Ανταλλαγή» state of the grid. */
export interface CalSwap {
  on: boolean;
  first: SwapCell | null;
  flip: () => void;
  /** Opens the dialog for a known first cell (the menu item «Ανταλλαγή με άλλον…», main #438). */
  open: (a: SwapCell) => void;
  /** The click on a cell while the switch is on (undefined: the grid picks spans as always). */
  pick?: (row: string, i: number) => void;
  node: JSX.Element;
}

/** The switch and the dialog. */
export function useCalSwap(model: CalModel): CalSwap {
  const { state } = useStore();
  const sw = useSwapDuties();
  const [on, setOn] = useState(false);
  const [first, setFirst] = useState<SwapCell | null>(null);
  const flip = () => {
    setOn(!on);
    setFirst(null);
  };
  const pick = (row: string, i: number) => {
    const c = swapCellOf(state, +row, model.days[i].d);
    if (!first) setFirst(c);
    else {
      setFirst(null);
      // the same cell again: the pick is cleared
      if (first.pid !== c.pid || first.date !== c.date) sw.open(first, c);
    }
  };
  return { on, first, flip, open: (a) => sw.open(a), pick: on ? pick : undefined, node: sw.node };
}
