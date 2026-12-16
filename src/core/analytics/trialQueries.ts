// The questions of the trial of an own field «ανά άτομο» or «συνολικό».
//
// Purpose: `trialQueries` (ONE question for the formula and one for each source it reads, all cut by the person or by the day) and
//   its `TrialQueries` shape.
// Does NOT: ask the engine, build the small table of the trial (renderer/pages/analyses/model/fieldTrial.ts) or draw.
// Owner layer: core/analytics (pure). Why: the own columns of «Πίνακας ατόμων» ask the same question as the trial, and the
//   paper that holds the table asks it too, so it lives here.
// Covering test: test/analyses-own-field.test.ts.
import { leavesOf } from './formulaShape';
import type { FormulaMeasure, Query, Term } from './types';

/** Whether the field is a number for each person or a total by day. */
export type TrialPer = 'person' | 'total';
const BY: Record<TrialPer, NonNullable<Query['by']>> = {
  person: [{ field: '$who' }],
  total: [{ field: 'day', by: 'day' }],
};

/** The questions of a trial: `main` is the formula, `leaves` the sources it reads, in the order of the formula. */
export interface TrialQueries {
  main: Query;
  leaves: Query[];
}
/** The questions for formula `expr` named `name`, over `range`; every one is cut by the person or by the day. */
export function trialQueries(expr: Term, per: TrialPer, name: string, range: Query['range']): TrialQueries {
  const leaves = leavesOf(expr);
  const measure: FormulaMeasure = { kind: 'formula', expr, label: name || 'Δικό μου πεδίο' };
  return {
    main: { source: leaves[0]?.source ?? 'people', range, by: BY[per], measure },
    leaves: leaves.map((l) => ({
      source: l.source,
      range,
      ...(l.only?.length ? { filters: l.only } : {}),
      by: BY[per],
      measure: l.measure,
    })),
  };
}
