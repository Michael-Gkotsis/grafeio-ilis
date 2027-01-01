// The values tables of a form as they are saved, when a count has conditions on own fields.
//
// Purpose: `cleanVals`: the conditions with no value yet are not kept, and the mark of the count follows.
// Does NOT: judge the conditions (valueFilters.ts) or save the form.
// Owner layer: core/reports (pure: no fs, no Electron, no React).
// Why: like the conditions of «Ποιοι μπαίνουν» (`cleanOwn`): a half-made condition is not part of the form.
// Covering test: test/of-s3b-values.test.ts.
import { ruleReady } from '../conds/valueRule';
import type { VExpr, ValueTable, VTerm } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { condField, ruleType } from './ownConds';
import { storedMetric } from './ownMark';
import { hasFilter } from './valueRows';

function cleanTerm(s: Pick<AppState, 'ownFields'>, t: VTerm): VTerm {
  if (!t.filter?.own) return t;
  const { own: list, ...rest } = t.filter;
  const own = list.filter((c) => {
    const f = condField(s, c.k);
    return !f || ruleReady(ruleType(f), c.rule);
  });
  if (own.length === list.length && own.length) return t;
  const filter = { ...rest, ...(own.length ? { own } : {}) };
  const term: VTerm = { sign: t.sign, metric: storedMetric(t.metric, filter) };
  return hasFilter(filter) ? { ...term, filter } : term;
}

/** The tables as the form keeps them; a table with no condition on an own field stays as it is. */
export function cleanVals(s: Pick<AppState, 'ownFields'>, vals: ValueTable[]): ValueTable[] {
  const expr = (e: VExpr): VExpr => e.map((t) => cleanTerm(s, t));
  return vals.map((t) => ({
    ...t,
    rows: t.rows.map((r) => ({ ...r, expr: expr(r.expr), ...(r.percentOf ? { percentOf: expr(r.percentOf) } : {}) })),
  }));
}
