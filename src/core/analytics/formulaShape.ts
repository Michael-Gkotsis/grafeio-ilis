// The shape of an own formula (L25.11): the reader of a stored term, the own measure and the own fields.
//
// Purpose: `readTerm`, `readFormula`, `readOwn` (readers that never throw), `leavesOf`, `OWN_KEY`, and the limits of a
//   formula (`MAX_DEPTH`, `MAX_NODES`, `MAX_LEAVES`, `MAX_FILTERS`, `MAX_OWN`, `MAX_LABEL`, `MAX_NUM`).
// Does NOT: check a field against a source, run anything or say the words (formulaCheck.ts, formulaRun.ts,
//   formulaText.ts). It imports only `types.ts`: the commands in the renderer's first chunk read a stored formula
//   through it, and the query engine must not come with it (see handlers/anaDefs.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a formula comes from a kept analysis or a definition of an older or damaged database; the limits keep the
//   work of one answer small on the target PC (2 GB RAM), and a bad part must never stop the start.
// Covering test: test/analytics-formula.test.ts.
import { SOURCE_IDS, type BaseMeasure, type Filter, type FormulaMeasure, type OwnField, type Term } from './types';

/** The deepest tree (the root is 1). */
export const MAX_DEPTH = 6;
/** The most nodes of a tree. */
export const MAX_NODES = 12;
/** The most leaves (numbers from a source) of a tree. */
export const MAX_LEAVES = 6;
/** The most filters of one leaf. */
export const MAX_FILTERS = 5;
/** The most own fields of a question. */
export const MAX_OWN = 6;
/** The longest label. */
export const MAX_LABEL = 80;
/** The biggest constant in a formula (absolute value). */
export const MAX_NUM = 1e6;
/** The key of an own field. */
export const OWN_KEY = /^f:[a-z0-9-]{1,40}$/;

const OPS = ['plus', 'minus', 'times', 'div', 'pctOf', 'diffFrom'];
const FIELDED = ['distinct', 'sum', 'mean', 'min', 'max', 'median'];
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isVal = (x: unknown): boolean => x === null || ['string', 'number', 'boolean'].includes(typeof x);
const isNumOrText = (x: unknown): x is number | string =>
  typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x));

/** A filter of the stored shape: a known op and the parts it needs; unknown properties are dropped. */
function readFilter(x: unknown): Filter | null {
  if (!isObj(x) || typeof x.field !== 'string' || typeof x.op !== 'string') return null;
  const field = x.field;
  switch (x.op) {
    case 'is':
    case 'isNot':
      return isVal(x.value) ? { op: x.op, field, value: x.value as never } : null;
    case 'oneOf':
    case 'noneOf':
      return Array.isArray(x.values) && x.values.every(isVal) ? { op: x.op, field, values: x.values } : null;
    case 'atLeast':
    case 'atMost':
      return isNumOrText(x.value) ? { op: x.op, field, value: x.value } : null;
    case 'between':
      return isNumOrText(x.lo) && isNumOrText(x.hi) ? { op: 'between', field, lo: x.lo, hi: x.hi } : null;
    case 'hasText':
      return typeof x.text === 'string' ? { op: 'hasText', field, text: x.text } : null;
    default:
      return null;
  }
}
function readBase(x: unknown): BaseMeasure | null {
  if (!isObj(x) || typeof x.kind !== 'string') return null;
  if (x.kind === 'count') return { kind: 'count' };
  if (!FIELDED.includes(x.kind) || typeof x.field !== 'string') return null;
  return { kind: x.kind, field: x.field } as BaseMeasure;
}
/** The counters of one read: nodes and leaves so far. */
interface Seen {
  nodes: number;
  leaves: number;
}
function readNode(x: unknown, depth: number, seen: Seen): Term | null {
  seen.nodes += 1;
  if (!isObj(x) || depth > MAX_DEPTH || seen.nodes > MAX_NODES) return null;
  switch (x.t) {
    case 'days':
      return { t: 'days' };
    case 'num':
      return typeof x.v === 'number' && Number.isFinite(x.v) && Math.abs(x.v) <= MAX_NUM ? { t: 'num', v: x.v } : null;
    case 'avg': {
      const of = readNode(x.of, depth + 1, seen);
      return of ? { t: 'avg', of } : null;
    }
    case 'op': {
      if (typeof x.op !== 'string' || !OPS.includes(x.op)) return null;
      const a = readNode(x.a, depth + 1, seen);
      const b = a && readNode(x.b, depth + 1, seen);
      return a && b ? { t: 'op', op: x.op as Extract<Term, { t: 'op' }>['op'], a, b } : null;
    }
    case 'leaf':
      return readLeaf(x, seen);
    default:
      return null;
  }
}
function readLeaf(x: Record<string, unknown>, seen: Seen): Term | null {
  seen.leaves += 1;
  const measure = readBase(x.measure);
  if (seen.leaves > MAX_LEAVES || !measure || !(SOURCE_IDS as readonly string[]).includes(x.source as string))
    return null;
  const leaf: Term = { t: 'leaf', source: x.source as (typeof SOURCE_IDS)[number], measure };
  if (x.only === undefined) return leaf;
  if (!Array.isArray(x.only) || x.only.length > MAX_FILTERS) return null;
  const only = x.only.map(readFilter);
  if (only.some((f) => !f)) return null;
  if (only.length) leaf.only = only as Filter[];
  return leaf;
}
/**
 * The term from a stored value of any shape, or null. Shape only (the fields are checked against the sources
 * elsewhere). Never throws. Limits: depth ≤ `MAX_DEPTH`, ≤ `MAX_NODES` nodes, ≤ `MAX_LEAVES` leaves, ≤ `MAX_FILTERS`
 * filters on a leaf, a constant is finite with |v| ≤ `MAX_NUM`. Unknown properties are dropped.
 */
export function readTerm(x: unknown): Term | null {
  return readNode(x, 1, { nodes: 0, leaves: 0 });
}
/** The label of a stored formula: a text of 1 to `MAX_LABEL` characters, else none. */
const labelOf = (x: unknown): string | undefined =>
  typeof x === 'string' && x.trim() && x.length <= MAX_LABEL ? x : undefined;
/** The formula measure from a stored value, or null. */
export function readFormula(x: unknown): FormulaMeasure | null {
  if (!isObj(x) || x.kind !== 'formula') return null;
  const expr = readTerm(x.expr);
  if (!expr) return null;
  const label = labelOf(x.label);
  return { kind: 'formula', expr, ...(label && { label }) };
}
/**
 * The own fields from a stored value: null for a bad list (not a list, too many, a bad key, a missing label or term, a
 * key twice); an empty or missing list is `[]`.
 */
export function readOwn(x: unknown): OwnField[] | null {
  if (x === undefined) return [];
  if (!Array.isArray(x) || x.length > MAX_OWN) return null;
  const out: OwnField[] = [];
  for (const e of x) {
    if (!isObj(e) || typeof e.key !== 'string' || !OWN_KEY.test(e.key) || out.some((o) => o.key === e.key)) return null;
    const label = labelOf(e.label);
    const expr = readTerm(e.expr);
    if (!label || !expr) return null;
    out.push({ key: e.key, label, expr });
  }
  return out;
}
/** The leaves of a term, left to right. */
export function leavesOf(t: Term): Extract<Term, { t: 'leaf' }>[] {
  switch (t.t) {
    case 'leaf':
      return [t];
    case 'avg':
      return leavesOf(t.of);
    case 'op':
      return [...leavesOf(t.a), ...leavesOf(t.b)];
    default:
      return [];
  }
}
