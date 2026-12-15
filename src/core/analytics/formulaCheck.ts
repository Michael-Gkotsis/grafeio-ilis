// The checks of an own formula against the sources: the fields of every leaf, its measure and its filters.
//
// Purpose: `leafQuery` (the question one leaf asks its own source), `planAll` (checks and compiles the leaves, with or
//   without rows), `formulaEarly` (the checks of a formula question that need no rows), `NO_OWN_IN_LEAF`.
// Does NOT: read rows, group or calculate (formulaRun.ts, ownFields.ts) or know the words (formulaText.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: every leaf runs over ITS source, so the groups (`by`) and the filters of the question must exist, with the same
//   type, in EVERY source of the formula; the error names the field and the source. A leaf may not read an own field
//   (`f:…`): own fields are made from leaves, so that would be a circle.
// Covering test: test/analytics-formula.test.ts.
import { compileList, type Test } from './filters';
import { leavesOf, readTerm } from './formulaShape';
import { checkMeasure } from './measures';
import { SOURCES, fieldIn } from './sources';
import type { DateBy, DayRange, Dim, FieldDef, Filter, Query, Term } from './types';

/** A leaf of a term. */
export type Leaf = Extract<Term, { t: 'leaf' }>;
/** What a leaf shares with the question around it: the days, the filters and the groups (an own field has none of the last two). */
export interface Scope {
  range: DayRange;
  filters?: Filter[];
  by?: Dim[];
}
/** A leaf checked: the group fields of its source and its compiled filters (the question's, then its own `only`). */
export interface LeafPlan {
  leaf: Leaf;
  dims: { def: FieldDef; by: DateBy }[];
  tests: Test[];
}
/** The sentence when a leaf reads an own field. */
export const NO_OWN_IN_LEAF = 'Ένας τύπος δεν μπορεί να χρησιμοποιεί δικά σου πεδία.';
const BYS: DateBy[] = ['day', 'week', 'month', 'weekday'];
const CELL_KEY = /^cell:/;
const isOwnKey = (k: unknown): boolean => typeof k === 'string' && k.startsWith('f:');

/** The question that leaf `leaf` asks its source: the filters of the scope and its own, its groups and its measure. */
export const leafQuery = (sc: Scope, leaf: Leaf): Query => ({
  source: leaf.source,
  range: sc.range,
  filters: [...(sc.filters || []), ...(leaf.only || [])],
  ...(sc.by ? { by: sc.by } : {}),
  measure: leaf.measure,
});
/** Does any field a leaf (or the scope) names start with `f:`? */
const usesOwn = (sc: Scope, leaf: Leaf): boolean =>
  (leaf.measure.kind !== 'count' && isOwnKey(leaf.measure.field)) ||
  [...(sc.filters || []), ...(leaf.only || [])].some((f) => isOwnKey(f.field)) ||
  (sc.by || []).some((d) => isOwnKey(d.field));
/**
 * Checks one leaf against its source: the fields of the groups, the measure and the filters; `extra` = the fields the
 * built rows brought (the ΗΚΑΙ cells), `lenient` = a `cell:…` field of the ΗΚΑΙ is a number when there are no rows.
 */
function planLeaf(sc: Scope, leaf: Leaf, extra: FieldDef[] | undefined, lenient: boolean): LeafPlan | string {
  if (usesOwn(sc, leaf)) return NO_OWN_IN_LEAF;
  const src = SOURCES[leaf.source];
  const find = (key: string): FieldDef | undefined => {
    if (typeof key !== 'string') return undefined;
    const def = fieldIn(src, key, extra);
    return (
      def || (lenient && leaf.source === 'hkai' && CELL_KEY.test(key) ? { key, label: key, type: 'num' } : undefined)
    );
  };
  const missing = (key: unknown): string => 'Το πεδίο «' + String(key) + '» δεν υπάρχει στην πηγή «' + src.label + '».';
  const dims: LeafPlan['dims'] = [];
  for (const d of sc.by || []) {
    const def = find(d.field);
    if (!def) return missing(d.field);
    if (def.type === 'num') return 'Το πεδίο «' + def.label + '» είναι αριθμός: δεν μπορεί να είναι ομάδα.';
    if (d.by !== undefined && (def.type !== 'date' || !BYS.includes(d.by)))
      return 'Λάθος «by» στο πεδίο «' + def.label + '».';
    dims.push({ def, by: d.by ?? 'day' });
  }
  if (leaf.measure.kind !== 'count' && leaf.measure.field !== '$who' && !find(leaf.measure.field))
    return missing(leaf.measure.field);
  const bad = checkMeasure(leaf.measure, find);
  if (bad) return bad;
  for (const f of [...(sc.filters || []), ...(leaf.only || [])]) if (!find(f.field)) return missing(f.field);
  const tests = compileList([...(sc.filters || []), ...(leaf.only || [])], find);
  return typeof tests === 'string' ? tests : { leaf, dims, tests };
}
/** The groups of two leaves must be the same field with the same type, or their cells would not line up. */
function sameDims(a: LeafPlan, b: LeafPlan): string | null {
  const bad = a.dims.findIndex((d, i) => d.def.type !== b.dims[i].def.type);
  return bad < 0
    ? null
    : 'Το πεδίο «' +
        a.dims[bad].def.label +
        '» δεν είναι το ίδιο στις πηγές «' +
        SOURCES[a.leaf.source].label +
        '» και «' +
        SOURCES[b.leaf.source].label +
        '».';
}
/**
 * Checks and compiles all the leaves for scope `sc`. `extraOf(leaf)` gives the fields the built rows of that leaf
 * brought (none when there are no rows); `lenient` as in `planLeaf`. The Greek error of the first problem.
 */
export function planAll(
  sc: Scope,
  leaves: Leaf[],
  extraOf: (leaf: Leaf) => FieldDef[] | undefined,
  lenient: boolean,
): LeafPlan[] | string {
  const plans: LeafPlan[] = [];
  for (const leaf of leaves) {
    const p = planLeaf(sc, leaf, extraOf(leaf), lenient);
    if (typeof p === 'string') return p;
    plans.push(p);
  }
  for (const p of plans.slice(1)) {
    const bad = sameDims(plans[0], p);
    if (bad) return bad;
  }
  return plans;
}
/** The `Source.check` of every leaf's own question (a metric leaf must name its metrics, a long range is refused). */
export function sourceChecks(sc: Scope, leaves: Leaf[]): string | null {
  for (const leaf of leaves) {
    const bad = SOURCES[leaf.source].check?.(leafQuery(sc, leaf));
    if (bad) return bad;
  }
  return null;
}
/**
 * The checks of a formula question that need no rows (the shape of the tree, no own fields beside it, the fields of
 * every leaf source, the measures, the filters, the checks of the sources). The Greek error, or null.
 */
export function formulaEarly(q: Query): string | null {
  const m = q.measure;
  if (m.kind !== 'formula') return null;
  if (!readTerm(m.expr)) return 'Ο τύπος δεν είναι σωστός (πολύ μεγάλος ή με λάθος μέρη).';
  if ((q.own || []).length) return 'Τα δικά σου πεδία δεν μπαίνουν σε ερώτηση με τύπο.';
  const leaves = leavesOf(m.expr);
  if (!leaves.length) return 'Ο τύπος θέλει τουλάχιστον έναν αριθμό από μια πηγή.';
  const sc: Scope = { range: q.range, filters: q.filters, by: q.by };
  const plans = planAll(sc, leaves, () => undefined, true);
  return typeof plans === 'string' ? plans : sourceChecks(sc, leaves);
}
