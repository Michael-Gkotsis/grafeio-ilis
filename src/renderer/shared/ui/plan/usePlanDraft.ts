// The draft of a plan while it is drawn: every action is one undo step.
//
// Purpose: `usePlanDraft(start)` holds the plan and the plans before it.
// Does NOT: save anything (the page sends the plan with its own command) or follow a later change of `start`: call
//   `reset` for that (after a save, or to edit another room).
// Owner layer: renderer/shared/ui. Why: the undo of the app is for stored data; a drawing has its own.
// Covering test: test/plan-editor.test.ts.
import { useCallback, useState } from 'react';
import type { Plan, PlanItem } from '../../../../core/plan/types';

/** At most this many steps back. */
export const UNDO_MAX = 100;

/** The draft and what can be done with it. */
export interface PlanDraft<I extends PlanItem> {
  plan: Plan<I>;
  /** Not the plan it started from. An undo back to the start is not dirty. */
  dirty: boolean;
  canUndo: boolean;
  /** A new plan = one step. The same object again is no step. */
  set: (next: Plan<I>) => void;
  undo: () => void;
  /** Start again: from `next`, or from the start (unsaved changes are lost). */
  reset: (next?: Plan<I>) => void;
}

interface Steps<I extends PlanItem> {
  start: Plan<I>;
  plan: Plan<I>;
  back: Plan<I>[];
}

/** The draft of one plan. */
export function usePlanDraft<I extends PlanItem>(start: Plan<I>): PlanDraft<I> {
  const [s, setS] = useState<Steps<I>>(() => ({ start, plan: start, back: [] }));
  const set = useCallback(
    (next: Plan<I>) =>
      setS((o) => (next === o.plan ? o : { ...o, plan: next, back: [...o.back, o.plan].slice(-UNDO_MAX) })),
    [],
  );
  const undo = useCallback(
    () => setS((o) => (o.back.length ? { ...o, plan: o.back[o.back.length - 1], back: o.back.slice(0, -1) } : o)),
    [],
  );
  const reset = useCallback(
    (next?: Plan<I>) => setS((o) => ({ start: next ?? o.start, plan: next ?? o.start, back: [] })),
    [],
  );
  return { plan: s.plan, dirty: s.plan !== s.start, canUndo: s.back.length > 0, set, undo, reset };
}
