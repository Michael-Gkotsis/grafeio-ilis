// A kept analysis of «Αναλύσεις»: its shape, the reader of the stored list and the chart the screen picks.
//
// Purpose: `SavedAnalysis` (name + question + chart), `readSaved` (the reader of kv «analyses»: never throws, drops
//   what it cannot use), `nameProblem` (the check of a name). `chartAuto` is in chartAuto.ts.
// Does NOT: run the question (query.ts), change the list (commands/handlers/analyses.ts) or draw (L25.4).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: users upgrade in place and an older or damaged `ilh.db` must never stop the start: the reader keeps only
//   the entries that have the shape of this version. `share` and `pin` (the place on the board) and `wide` (L25.6)
//   are stored; the levels read `share`.
// Covering test: test/analytics-saved.test.ts.
import {
  BASE_KINDS,
  FORMULA_OPS,
  SOURCE_IDS,
  type ChartKind,
  type Measure,
  type Query,
  type SavedAnalysis,
} from './types';

export type { ChartKind, SavedAnalysis };

/** The most cards on the «Πίνακας ελέγχου» (L25.6). */
export const BOARD_MAX = 8;
/** The longest name. */
export const NAME_MAX = 80;
const CHARTS: ChartKind[] = ['auto', 'bars', 'columns', 'stacked', 'line', 'map', 'tiles', 'table'];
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

/** The Greek problem of a name (after trim: 1 to 80 characters), or null. */
export const nameProblem = (name: unknown): string | null => {
  const t = typeof name === 'string' ? name.trim() : '';
  if (!t) return 'Γράψε ένα όνομα για την ανάλυση';
  return t.length > NAME_MAX ? 'Το όνομα είναι πολύ μεγάλο (το πολύ ' + NAME_MAX + ' γράμματα)' : null;
};

/** One part of a stored own measure: an object with a known base kind; `only` only when it is a list. */
function readPart(x: unknown): { m: unknown; only?: unknown[] } | null {
  if (!isObj(x) || !isObj(x.m) || !(BASE_KINDS as readonly unknown[]).includes(x.m.kind)) return null;
  return { m: x.m, ...(Array.isArray(x.only) ? { only: x.only } : {}) };
}
/**
 * The stored measure: a base or derived one as it is; an own measure («formula», L25.7) only with two readable parts and
 * a known operation (`label` kept when it is text). An older version drops a kept analysis with an own measure.
 */
function readMeasure(m: Record<string, unknown>): Measure | null {
  if (typeof m.kind !== 'string') return null;
  if (m.kind !== 'formula') return MEASURES.includes(m.kind) ? (m as unknown as Measure) : null;
  const a = readPart(m.a);
  const b = readPart(m.b);
  if (!a || !b || !(FORMULA_OPS as readonly unknown[]).includes(m.op)) return null;
  return {
    kind: 'formula',
    a,
    op: m.op,
    b,
    ...(typeof m.label === 'string' ? { label: m.label } : {}),
  } as unknown as Measure;
}
/** A light check of the stored question; the full check is `checkQuery`. Keeps only the known properties. */
function readQuery(x: unknown): Query | null {
  if (!isObj(x) || typeof x.source !== 'string' || !(SOURCE_IDS as readonly string[]).includes(x.source)) return null;
  const r = x.range;
  if (!isObj(r) || typeof r.from !== 'string' || typeof r.to !== 'string' || !ISO.test(r.from) || !ISO.test(r.to))
    return null;
  const m = isObj(x.measure) ? readMeasure(x.measure) : null;
  if (!m) return null;
  if (x.filters !== undefined && !Array.isArray(x.filters)) return null;
  if (x.by !== undefined && !Array.isArray(x.by)) return null;
  const q = { source: x.source, range: { from: r.from, to: r.to }, measure: m } as unknown as Query;
  if (x.filters) q.filters = x.filters as Query['filters'];
  if (x.by) q.by = x.by as Query['by'];
  return q;
}

/**
 * The kept analyses from a stored value of any shape. Never throws: what is not an object, has no text id or name, or
 * has a question that fails the light check is left out; unknown properties are dropped. A bad `chart` becomes 'auto'.
 */
export function readSaved(x: unknown): SavedAnalysis[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((e): SavedAnalysis[] => {
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || typeof e.name !== 'string') return [];
    const query = readQuery(e.query);
    if (!query) return [];
    const a: SavedAnalysis = {
      id: e.id,
      name: e.name,
      query,
      chart: CHARTS.includes(e.chart as ChartKind) ? (e.chart as ChartKind) : 'auto',
      made: typeof e.made === 'string' && ISO.test(e.made) ? e.made : '',
    };
    if (e.share === 'mine' || e.share === 'above') a.share = e.share;
    if (typeof e.changed === 'string' && ISO.test(e.changed)) a.changed = e.changed;
    if (typeof e.pin === 'number' && Number.isFinite(e.pin)) a.pin = e.pin;
    if (e.wide === true) a.wide = true;
    return [a];
  });
}
