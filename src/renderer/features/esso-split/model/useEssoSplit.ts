// The state of the switch «Οργανική / ΕΣΣΟ / Όλοι» (PD.2b, Michael 15/12): who is a guest, the chosen value, the filter.
// Purpose: `useEssoSplit` reads the route param `ess` (screen state: nothing is saved), makes the split ONCE per
//   people / settings change, and gives `keep(person)` for the rows a screen DRAWS.
// Does NOT: change any command, Excel or print: screens use `keep` only for the rows they draw.
// Owner layer: renderer/features/esso-split. Why: four screens share one rule; with no guest soldier `split` is null,
//   `keep` is always true and the screens draw exactly what they drew before.
// Covering test: test/pd2b-split-screen.test.ts.
import { useMemo } from 'react';
import { inSplit, seriesMark, splitOf, splitVal, type Split, type SplitVal } from '../../../../core/esso/guestSplit';
import { useNav, useStore } from '../../../shared/model';

/** What `useEssoSplit` gives a screen. */
export interface EssoSplitState {
  /** The two groups; null = the unit has no guest soldier (draw nothing extra). */
  split: Split | null;
  /** The chosen value; 'all' without a split. */
  val: SplitVal;
  /** Does the person belong to the group that is shown? Always true for 'all'. */
  keep: (p: { id: number }) => boolean;
  /** `keep` while a group is chosen, else null (nothing to cut). */
  cut: ((p: { id: number }) => boolean) | null;
  /** The series mark of a guest row (two series only), else ''. */
  mark: (id: number) => string;
  /** Write the route param (`undefined` for «Όλοι», the default). */
  pick: (v: SplitVal) => void;
}

/** The split of the open state and the value in the route param `paramName` (default `ess`). */
export function useEssoSplit(paramName = 'ess'): EssoSplitState {
  const { state } = useStore();
  const nav = useNav();
  const split = useMemo(() => splitOf(state), [state.people, state.settings]);
  const val = split ? splitVal(nav.params[paramName]) : 'all';
  const keep = useMemo(() => inSplit(split, val), [split, val]);
  const cut = split && val !== 'all' ? keep : null;
  const mark = (id: number) => seriesMark(split, id);
  const pick = (v: SplitVal) => nav.set({ [paramName]: v === 'all' ? undefined : v });
  return { split, val, keep, cut, mark, pick };
}
