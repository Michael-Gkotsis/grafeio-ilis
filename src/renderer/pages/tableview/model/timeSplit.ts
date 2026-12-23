// What the tab «Περίοδος» can offer under «Χώρισε τον χρόνο», and the changes it makes.
//
// Purpose: `splitOffer` = the columns that can be split and why a choice is closed; `setSplit`; `fitSteps`.
// Does NOT: count or draw. The rules are the engine's: the same `splitPlan` says yes or no here.
// Owner layer: renderer/pages/tableview (pure).
// Why: the screen never offers a choice that the engine refuses with an error page.
// Covering test: test/tableview-time-screen.test.ts.
import {
  bucketsOf,
  MAX_BUCKETS,
  resolvePeriod,
  splitPlan,
  textsOf,
  type TableDef,
  type TimeStep,
} from '../../../../core/tableview';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { colOf } from './edit';

export const STEPS: TimeStep[] = ['day', 'week', 'month'];

/** «Όχι / Ανά μέρα / …» of the tab. */
export const STEP_LABELS: Record<TimeStep, string> = { day: 'Ανά μέρα', week: 'Ανά εβδομάδα', month: 'Ανά μήνα' };

/** How many steps of `step` the period of `def` has; 0 when the period cannot be told. */
function stepCount(s: AppState, def: TableDef, step: TimeStep, today: ISODate): number {
  const r = resolvePeriod(s, def.period, { today, now: 0 });
  return r.ok ? bucketsOf(r.from, r.to, step).length : 0;
}

/** Why the engine refuses this column, or ''. The smallest step (months) is asked: the number of steps is apart. */
function refusal(s: AppState, def: TableDef, col: string, all: boolean, today: ISODate): string {
  const trial: TableDef = { ...def, split: { step: 'month', col } };
  const r = splitPlan(s, trial, trial, () => textsOf(s, def), { today, now: 0 }, all);
  return r.ok ? '' : r.error;
}

/** A column that can be split. */
export interface SplitChoice {
  id: string;
  name: string;
}

export interface SplitOffer {
  choices: SplitChoice[];
  /** The column of the split, or the one a new split takes. */
  col: string;
  /** Why no column can be split; then every step is closed. */
  closed: string;
  /** Why a step is closed, or ''. */
  off: Record<TimeStep, string>;
}

/** The offer for a table whose rows are not days. */
export function splitOffer(s: AppState, def: TableDef, all: boolean, today: ISODate): SplitOffer {
  const texts = textsOf(s, def);
  const fit: SplitChoice[] = [];
  let why = '';
  for (const id of def.cols) {
    const error = def.cmp ? 'Στη σύγκριση ο χρόνος δεν μπαίνει σε στήλες' : refusal(s, def, id, all, today);
    if (error) why ||= error;
    else fit.push({ id, name: colOf(s, def, id)?.name ?? id });
  }
  // the first that counts over the period, else the first that fits; the men of a group hardly change with the days
  const counts = (id: string) =>
    def.row.by === 'thing' || (id !== 'pd.men' && texts.find((t) => t.id === id)?.shape === 'period');
  const first = fit.find((c) => counts(c.id)) ?? fit[0];
  const now = def.split && fit.find((c) => c.id === def.split!.col);
  const tooMany = (step: TimeStep) =>
    stepCount(s, def, step, today) > MAX_BUCKETS
      ? 'Ως ' + MAX_BUCKETS + ' ' + { day: 'μέρες', week: 'εβδομάδες', month: 'μήνες' }[step]
      : '';
  return {
    choices: fit,
    col: (now ?? first)?.id ?? '',
    closed: fit.length ? '' : why,
    off: { day: tooMany('day'), week: tooMany('week'), month: tooMany('month') },
  };
}

/** The definition with the steps of `col`; with no step, without them. */
export function setSplit(def: TableDef, step: TimeStep | null, col: string): TableDef {
  if (step && col) return { ...def, split: { step, col } };
  const { split: _split, ...rest } = def;
  return rest;
}

/** A longer period than the step can show takes the next larger step, so no choice ends in an error. */
export function fitSteps(s: AppState, def: TableDef, today: ISODate): TableDef {
  const split = def.split;
  if (!split) return def;
  const step = STEPS.slice(STEPS.indexOf(split.step)).find((x) => stepCount(s, def, x, today) <= MAX_BUCKETS);
  return !step || step === split.step ? def : { ...def, split: { ...split, step } };
}
