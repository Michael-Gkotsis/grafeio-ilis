// The reader of a stored question of the analytics engine.
//
// Purpose: `readQuery`: a light check of a question kept inside a form of «Έντυπα» (`Report.ana`); never throws.
// Does NOT: run the question (query.ts) or make the full check (`checkQuery`).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: users upgrade in place and a damaged form must never stop the start.
// Covering test: test/analytics-paper.test.ts.
import { readFormula, readOwn } from './formulaShape';
import { SOURCE_IDS, type Query } from './types';

const MEASURES = [
  'count',
  'distinct',
  'sum',
  'mean',
  'min',
  'max',
  'median',
  'shareRow',
  'shareCol',
  'shareTotal',
  'diffMean',
];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** A light check of the stored question; the full check is `checkQuery`. Keeps only the known properties. */
export function readQuery(x: unknown): Query | null {
  if (!isObj(x) || typeof x.source !== 'string' || !(SOURCE_IDS as readonly string[]).includes(x.source)) return null;
  const r = x.range;
  if (!isObj(r) || typeof r.from !== 'string' || typeof r.to !== 'string' || !ISO.test(r.from) || !ISO.test(r.to))
    return null;
  const m = x.measure;
  const formula = isObj(m) && m.kind === 'formula' ? readFormula(m) : null;
  if (!isObj(m) || typeof m.kind !== 'string' || (m.kind === 'formula' ? !formula : !MEASURES.includes(m.kind)))
    return null;
  const own = readOwn(x.own);
  if (!own) return null;
  if (x.filters !== undefined && !Array.isArray(x.filters)) return null;
  if (x.by !== undefined && !Array.isArray(x.by)) return null;
  const q = { source: x.source, range: { from: r.from, to: r.to }, measure: formula ?? m } as unknown as Query;
  if (own.length) q.own = own;
  if (x.filters) q.filters = x.filters as Query['filters'];
  if (x.by) q.by = x.by as Query['by'];
  return q;
}
