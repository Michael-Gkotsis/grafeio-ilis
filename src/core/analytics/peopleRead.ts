// The reader of a stored «Πίνακας ατόμων» definition: never throws, keeps only what the engine can run.
//
// Purpose: `readPeopleDef(x)` (a plain checked copy of a `PeopleDef`, or null).
// Does NOT: run a question or change a definition.
// Owner layer: core/analytics (pure). Why: a form of «Έντυπα» keeps the definition inside the settings, and a settings file
//   can be old, damaged or made by another version: the reader drops a column or a condition it does not know and refuses
//   the whole table when a question of it fails `checkQuery`.
// Covering test: test/analytics-paper.test.ts.
import { readFormula } from './formulaShape';
import type { Look } from './numFmt';
import type { PeopleCol, PeopleDef, PeopleOrder } from './peopleTypes';
import { peopleAsks } from './peopleAsk';
import { checkQuery } from './query';
import { SOURCE_IDS, type BaseMeasure, type Filter, type SourceId } from './types';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): string | null => (typeof x === 'string' && x.length > 0 && x.length <= 120 ? x : null);
const OPS = ['is', 'isNot', 'oneOf', 'noneOf', 'atLeast', 'atMost', 'between', 'hasText'];

const filtersOf = (x: unknown): Filter[] =>
  Array.isArray(x)
    ? x.filter((f): f is Filter => isObj(f) && OPS.includes(f.op as string) && str(f.field) !== null)
    : [];
function measureOf(x: unknown): BaseMeasure | null {
  if (!isObj(x)) return null;
  if (x.kind === 'count') return { kind: 'count' };
  const f = str(x.field);
  if (f && ['distinct', 'sum', 'mean', 'min', 'max', 'median'].includes(x.kind as string))
    return { kind: x.kind, field: f } as BaseMeasure;
  return null;
}
function colOf(x: unknown): PeopleCol | null {
  if (!isObj(x)) return null;
  const id = str(x.id);
  if (!id) return null;
  if (x.kind === 'field') {
    const field = str(x.field);
    const lbl = str(x.label);
    return field ? { id, kind: 'field', field, ...(lbl ? { label: lbl } : {}) } : null;
  }
  const label = str(x.label);
  if (!label) return null;
  if (x.kind === 'num') {
    const m = measureOf(x.measure);
    const unit = typeof x.unit === 'string' ? x.unit.slice(0, 60) : '';
    if (!m || !(SOURCE_IDS as readonly unknown[]).includes(x.source)) return null;
    const only = filtersOf(x.only);
    return { id, kind: 'num', label, unit, source: x.source as SourceId, measure: m, ...(only.length ? { only } : {}) };
  }
  if (x.kind === 'own') {
    const f = readFormula({ kind: 'formula', expr: x.expr });
    if (!f) return null;
    const lk = isObj(x.look) ? x.look : {};
    const look = {
      ...(['num', 'pct', 'people'].includes(lk.show as string) ? { show: lk.show } : {}),
      ...([0, 1, 2].includes(lk.dec as number) ? { dec: lk.dec } : {}),
    } as Look;
    return { id, kind: 'own', label, expr: f.expr, look };
  }
  return null;
}
function orderOf(x: unknown, cols: PeopleCol[]): PeopleOrder | null {
  if (!isObj(x) || (x.dir !== 'asc' && x.dir !== 'desc')) return null;
  const col = str(x.col);
  return col && (col === 'name' || cols.some((c) => c.id === col)) ? { col, dir: x.dir } : null;
}

/** The checked copy of a stored definition; null when it is not a table the engine can run. */
export function readPeopleDef(x: unknown): PeopleDef | null {
  if (!isObj(x) || (x.source !== 'people' && x.source !== 'cadre')) return null;
  const r = x.range;
  if (!isObj(r) || typeof r.from !== 'string' || typeof r.to !== 'string' || !ISO.test(r.from) || !ISO.test(r.to))
    return null;
  if (!Array.isArray(x.cols) || x.cols.length > 40) return null;
  const cols = x.cols.map(colOf);
  if (cols.some((c) => c === null) || new Set(cols.map((c) => c?.id)).size !== cols.length) return null;
  const real = cols as PeopleCol[];
  const groups = Array.isArray(x.groups) && x.groups.length ? x.groups.slice(0, 20).map(filtersOf) : [[]];
  const only = Array.isArray(x.only) ? x.only.filter((k): k is string => typeof k === 'string').slice(0, 5000) : null;
  const bar = str(x.bar);
  const def: PeopleDef = {
    source: x.source,
    range: { from: r.from, to: r.to },
    groups,
    ...(only ? { only } : {}),
    cols: real,
    groupBy: str(x.groupBy),
    order: orderOf(x.order, real),
    bar: bar && real.some((c) => c.id === bar) ? bar : null,
  };
  return peopleAsks(def).every((q) => checkQuery(q) === null) ? def : null;
}
