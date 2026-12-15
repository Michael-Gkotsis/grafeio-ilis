// Runs a formula as the measure of a question: every leaf over its own source, the same groups, one tree.
//
// Purpose: `runFormula` (the table of a formula question), `Provider` (the rows of a source for a question),
//   `cached` (a provider that builds each source once per run), `buildKey`, `needs` (the builds a question asks for).
// Does NOT: read the state or the offices (the provider does: runQuery and runQueryEach give it), check without rows
//   (formulaCheck.ts), calculate (formulaGrid.ts) or make own fields (ownFields.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: «υπηρεσίες ÷ άτομα» by room needs duties and people side by side. Each leaf groups ITS rows with the same
//   group keys, the row and column keys are the union of the leaves' keys, and every total is the tree on the rows of
//   the whole row, column or table (so a total of a ratio is never the sum of the cells). The provider makes the same
//   code serve one office and «Όλη η Μονάδα» (the rows of every office joined).
// Covering tests: test/analytics-formula.test.ts, test/analytics-formula-property.test.ts, test/analytics-each.test.ts.
import type { RoomsIn } from '../model/roomNames';
import { planAll, leafQuery, type Leaf, type LeafPlan, type Scope } from './formulaCheck';
import { evalGrid, tableValues, type GridEnv, type Vals } from './formulaGrid';
import { leavesOf } from './formulaShape';
import { byOrder, EMPTY_KEY, groupOf, type Group } from './group';
import { evalBaseOrNull } from './measures';
import { daysIn, type Built } from './srcCommon';
import {
  valOf,
  type Val,
  type BaseMeasure,
  type FactRow,
  type FormulaMeasure,
  type Query,
  type Result,
  type SourceId,
} from './types';

/** The rows of `source` for question `q` (the question carries the days and the filters the source may read). */
export type Provider = (source: SourceId, q: Query) => Built;
/** The key of a build: one source once, except `metrics`, whose rows depend on the filters (it builds only the asked metrics). */
export const buildKey = (source: SourceId, q: Query): string =>
  source + (source === 'metrics' ? JSON.stringify(q.filters ?? null) : '');
/** A provider that asks `raw` once for each `buildKey`. */
export function cached(raw: Provider): Provider {
  const memo = new Map<string, Built>();
  return (source, q) => {
    const key = buildKey(source, q);
    let b = memo.get(key);
    if (!b) {
      b = raw(source, q);
      memo.set(key, b);
    }
    return b;
  };
}
/** The scope of the leaves of a question: its days, filters and groups. */
const scopeOf = (q: Query): Scope => ({ range: q.range, filters: q.filters, by: q.by });
/**
 * The builds a question asks for, each once: the question's own source, plus (a formula) the source of every leaf, plus
 * (own fields) the sources of their leaves. The main process reads these from the copies before it answers.
 */
export function needs(q: Query): { source: SourceId; q: Query }[] {
  const asks: { source: SourceId; q: Query }[] = q.measure.kind === 'formula' ? [] : [{ source: q.source, q }];
  const trees = [
    ...(q.measure.kind === 'formula' ? [{ sc: scopeOf(q), expr: q.measure.expr }] : []),
    ...(q.own || []).map((o) => ({ sc: { range: q.range } as Scope, expr: o.expr })),
  ];
  for (const { sc, expr } of trees)
    for (const leaf of leavesOf(expr)) asks.push({ source: leaf.source, q: leafQuery(sc, leaf) });
  const seen = new Set<string>();
  return asks.filter((a) => {
    const k = buildKey(a.source, a.q);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const ALL: Group = { key: EMPTY_KEY, label: 'Σύνολο', sort: null };
const cellKey = (a: string, b: string): string => a + '\u0000' + b;
/** The rows of a leaf, cut by the groups: key of the cell → rows; the groups met go into the shared maps. */
function cutLeaf(
  rows: FactRow[],
  plan: LeafPlan,
  seen: { rm: Map<string, Group>; cm: Map<string, Group> },
  st?: RoomsIn,
): Map<string, FactRow[]> {
  const at = new Map<string, FactRow[]>();
  const [d0, d1] = plan.dims;
  // a year of rows has a few hundred different values: the group of a value is made once (a day builds a label)
  const memo = [new Map<Val | undefined, Group>(), new Map<Val | undefined, Group>()];
  const groupFor = (k: 0 | 1, d: LeafPlan['dims'][number] | undefined, r: FactRow): Group => {
    if (!d) return ALL;
    const v = valOf(r, d.def.key);
    let g = memo[k].get(v);
    if (!g) {
      g = groupOf(d.def, d.by, v, st);
      memo[k].set(v, g);
    }
    return g;
  };
  for (const r of rows) {
    if (!plan.tests.every((t) => t.test(valOf(r, t.key)))) continue;
    const a = groupFor(0, d0, r);
    const b = groupFor(1, d1, r);
    if (!seen.rm.has(a.key)) seen.rm.set(a.key, a);
    if (!seen.cm.has(b.key)) seen.cm.set(b.key, b);
    const k = cellKey(a.key, b.key);
    const cell = at.get(k);
    if (cell) cell.push(r);
    else at.set(k, [r]);
  }
  return at;
}
/** The value of base measure `m` at every place of a leaf's grid (rows of each cell, of each row, column and the table). */
function leafVals(m: BaseMeasure, grid: FactRow[][][], nc: number): Vals {
  const val = (rows: FactRow[]) => evalBaseOrNull(m, rows);
  const rowRows = grid.map((row) => row.flat());
  const colRows = Array.from({ length: nc }, (_, j) => grid.flatMap((row) => row[j]));
  return {
    cells: grid.map((row) => row.map(val)),
    rows: rowRows.map(val),
    cols: colRows.map(val),
    total: val(rowRows.flat()),
  };
}
const whoOf = (rows: FactRow[]): string[] => {
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.who) seen.add(r.who);
    for (const m of r.members || []) seen.add(m);
  }
  return [...seen];
};
/**
 * Answers a formula question: see the header. `{ ok: false, error }` for a field a leaf's source does not have, groups
 * of different types in two sources, or a bad source question. The table has the optional mask `none` (true = no
 * value); the number stored there is 0. The ids and people of a cell are the union of the rows of every leaf there.
 * @param provider builds the rows of a source (`cached` is applied by the callers)
 * @param st the room names of the office (none = the default words)
 * @see test/analytics-formula.test.ts
 */
export function runFormula(q: Query, provider: Provider, st?: RoomsIn): Result {
  const m = q.measure as FormulaMeasure;
  const leaves = leavesOf(m.expr);
  const builts = new Map<Leaf, Built>(leaves.map((l) => [l, provider(l.source, leafQuery(scopeOf(q), l))]));
  const plans = planAll(scopeOf(q), leaves, (l) => builts.get(l)?.extra, false);
  if (typeof plans === 'string') return { ok: false, error: plans };
  const seen = { rm: new Map<string, Group>(), cm: new Map<string, Group>() };
  const cuts = plans.map((p) => cutLeaf((builts.get(p.leaf) as Built).rows, p, seen, st));
  const rk = plans[0].dims[0] ? [...seen.rm.values()].sort(byOrder) : [ALL];
  const ck = plans[0].dims[1] ? [...seen.cm.values()].sort(byOrder) : [ALL];
  const grids = cuts.map((at) => rk.map((a) => ck.map((b) => at.get(cellKey(a.key, b.key)) || [])));
  const vals = new Map<Leaf, Vals>(plans.map((p, i) => [p.leaf, leafVals(p.leaf.measure, grids[i], ck.length)]));
  const env: GridEnv = {
    leaf: (l) => vals.get(l) as Vals,
    days: daysIn(q.range.from, q.range.to),
    nr: rk.length,
    nc: ck.length,
  };
  const out = tableValues(m.expr, evalGrid(m.expr, env));
  const cellRows = (i: number, j: number): FactRow[] => grids.flatMap((g) => g[i][j]);
  return {
    ok: true,
    rows: rk.map(({ key, label }) => ({ key, label })),
    cols: ck.map(({ key, label }) => ({ key, label })),
    ...out,
    ids: rk.map((_, i) => ck.map((__, j) => [...new Set(cellRows(i, j).map((r) => r.id))])),
    who: rk.map((_, i) => ck.map((__, j) => whoOf(cellRows(i, j)))),
    missing: [],
  };
}
