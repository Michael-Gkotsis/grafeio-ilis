// Own fields (L25.11): a number for EACH PERSON from a formula, offered as a `num` field of the rows of a source.
//
// Purpose: `ownDefs` (the fields), `checkOwn` (the checks that need no rows), `applyOwn` (puts the values into the rows).
// Does NOT: run a formula as the measure of a question (formulaRun.ts) or read the state (the provider does).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: «υπηρεσίες ÷ (μέρες περιόδου − μέρες απουσίας) × 10» is a number of a person; once it is a field, every measure
//   (a mean by room), group-free filter or drill works on it like on any field. Each leaf is grouped by `who` over
//   the days of the question; the question's own filters and groups do NOT cut the leaves (they cut the rows of the
//   source). The people are those of the rows of the source and of every leaf; `avg` is the mean over them that have a
//   value. A person with no value (a division by 0, an empty mean) gets null, never 0.
// Covering test: test/analytics-formula.test.ts.
import { leafQuery, planAll, sourceChecks, type Leaf, type LeafPlan, type Scope } from './formulaCheck';
import { evalGrid, finish, type GridEnv, type V, type Vals } from './formulaGrid';
import { OWN_KEY, MAX_OWN, leavesOf, readTerm } from './formulaShape';
import type { Provider } from './formulaRun';
import { evalBaseOrNull } from './measures';
import { daysIn, type Built } from './srcCommon';
import { valOf, type FactRow, type FieldDef, type OwnField, type Query } from './types';

/** The `num` fields of the own fields of a question. */
export const ownDefs = (own: OwnField[] | undefined): FieldDef[] =>
  (own || []).map((o) => ({ key: o.key, label: o.label, type: 'num' as const }));

const prefix = (o: OwnField, error: string): string => 'Δικό σου πεδίο «' + o.label + '»: ' + error;
/** The checks of the own fields of `q` that need no rows: the list, the keys, the trees, the fields of the leaves. */
export function checkOwn(q: Query): string | null {
  const own = q.own || [];
  if (!own.length) return null;
  if (own.length > MAX_OWN) return 'Το πολύ ' + MAX_OWN + ' δικά σου πεδία.';
  const sc: Scope = { range: q.range };
  for (const [i, o] of own.entries()) {
    if (typeof o.key !== 'string' || !OWN_KEY.test(o.key) || own.findIndex((x) => x.key === o.key) !== i)
      return 'Το κλειδί του δικού σου πεδίου δεν είναι σωστό.';
    if (!readTerm(o.expr)) return prefix(o, 'ο τύπος δεν είναι σωστός.');
    const leaves = leavesOf(o.expr);
    const plans = planAll(sc, leaves, () => undefined, true);
    const bad = typeof plans === 'string' ? plans : sourceChecks(sc, leaves);
    if (bad) return prefix(o, bad);
  }
  return null;
}

/** The rows of every leaf of one own field, cut by person; the people of the source and of the leaves, in first-seen order. */
function byPerson(
  o: OwnField,
  base: Built,
  q: Query,
  provider: Provider,
): { people: string[]; cuts: Map<Leaf, Map<string, FactRow[]>> } | string {
  const sc: Scope = { range: q.range };
  const leaves = leavesOf(o.expr);
  const builts = new Map(leaves.map((l) => [l, provider(l.source, leafQuery(sc, l))]));
  const plans = planAll(sc, leaves, (l) => builts.get(l)?.extra, false);
  if (typeof plans === 'string') return prefix(o, plans);
  const people = new Set<string>(base.rows.flatMap((r) => (r.who ? [r.who] : [])));
  const cuts = new Map<Leaf, Map<string, FactRow[]>>(plans.map((p: LeafPlan) => [p.leaf, new Map()]));
  for (const p of plans) {
    const into = cuts.get(p.leaf) as Map<string, FactRow[]>;
    for (const r of (builts.get(p.leaf) as Built).rows) {
      if (!r.who || !p.tests.every((t) => t.test(valOf(r, t.key)))) continue;
      people.add(r.who);
      const l = into.get(r.who);
      if (l) l.push(r);
      else into.set(r.who, [r]);
    }
  }
  return { people: [...people], cuts };
}
/** The value of one own field for each person key. */
function valuesOf(o: OwnField, base: Built, q: Query, provider: Provider): Map<string, V> | string {
  const got = byPerson(o, base, q, provider);
  if (typeof got === 'string') return got;
  const { people, cuts } = got;
  // people are the rows of a grid of one column: a cell has one person, so `avg` is the mean over the people
  const vals = new Map<Leaf, Vals>(
    [...cuts].map(([leaf, byWho]) => {
      const col = people.map((p) => evalBaseOrNull(leaf.measure, byWho.get(p) || []));
      return [leaf, { cells: col.map((v) => [v]), rows: col, cols: [null], total: null }];
    }),
  );
  const env: GridEnv = {
    leaf: (l) => vals.get(l) as Vals,
    days: daysIn(q.range.from, q.range.to),
    nr: people.length,
    nc: 1,
  };
  const out = evalGrid(o.expr, env);
  return new Map(people.map((p, i) => [p, finish(o.expr, out.cells[i][0])]));
}
/**
 * The rows of `base` with the own fields of `q` added: each row that has a `who` gets the value of his person, any
 * other row gets null. A copy of every row (the rows of a source may be shared). Gives the error sentence of a leaf
 * that does not fit its source.
 */
export function applyOwn(q: Query, base: Built, provider: Provider): Built | string {
  const own = q.own || [];
  if (!own.length) return base;
  const values: Map<string, V>[] = [];
  for (const o of own) {
    const v = valuesOf(o, base, q, provider);
    if (typeof v === 'string') return v;
    values.push(v);
  }
  const rows = base.rows.map((r): FactRow => {
    const who = r.who;
    const add = Object.fromEntries(own.map((o, k) => [o.key, who ? (values[k].get(who) ?? null) : null]));
    return { ...r, v: { ...r.v, ...add } };
  });
  return { rows, extra: [...(base.extra || []), ...ownDefs(own)] };
}
