// The state of the steps page: which step is open, which were opened, and the counts the rows read.
//
// Purpose: `useSteps(m)` holds `at` (the open step) and `seen` (the opened ones, for the ✓), gives `go` (a chip or an
//   underlined word of the sentence), `next`, `back` (before the first step: the start page), and `facts` (the people and
//   the number of rooms, for the counts at the right of a row).
// Does NOT: change the question (the steps call `m.setQ`) or run it (useAnalysis.ts).
// Owner layer: renderer/pages/analyses. Why: the steps are a view on the SAME question as the answer page, so leaving and
//   coming back keeps the question; only the open step is local.
// Covering test: test/analyses-screen.test.ts.
import { useMemo, useState } from 'react';
import { DEFAULT_ROOMS } from '../../../../core/model/rooms';
import { useStore } from '../../../shared/model';
import { markSeen, STEPS, type Facts, type StepAt } from './steps';
import { useOwnPerson } from './useOwnPerson';
import type { AnalysisModel } from './useAnalysis';

/** What `useSteps()` gives. */
export interface StepsModel {
  at: StepAt;
  seen: StepAt[];
  facts: Facts;
  go: (to: StepAt) => void;
  next: () => void;
  back: () => void;
  /** The open step is the last one. */
  last: boolean;
}

/** The steps state for the question of `m`. */
export function useSteps(m: AnalysisModel): StepsModel {
  const { state } = useStore();
  const [at, setAt] = useState<StepAt>(0);
  const [seen, setSeen] = useState<StepAt[]>([0]);
  const own = useOwnPerson();
  const facts = useMemo<Facts>(
    () => ({ people: state.people, rooms: (state.settings.rooms ?? DEFAULT_ROOMS).n, own }),
    [state.people, state.settings.rooms, own],
  );
  const go = (to: StepAt) => {
    setAt(to);
    setSeen((s) => markSeen(s, to));
  };
  const last = at === STEPS.length - 1;
  return {
    at,
    seen,
    facts,
    go,
    last,
    next: () => (last ? m.toAnswer() : go((at + 1) as StepAt)),
    back: () => (at === 0 ? m.fresh() : go((at - 1) as StepAt)),
  };
}
