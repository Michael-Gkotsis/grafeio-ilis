// The own measures («Δικό μου μέγεθος», L25.7): the check and the value of `{ kind: 'formula', a, op, b }`.
//
// Purpose: `compileFormula` (checks the two parts, their `only` filters, the operation and the name; gives the function
//   that makes the number of a cell from its rows), `MAX_PART_FILTERS`, `LABEL_MAX` (`FORMULA_OPS` and `BASE_KINDS` are in types.ts).
// Does NOT: group rows or build the table (query.ts), write the words of a formula (formulaText.ts) or read a stored
//   question (saved.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the user builds a formula from choices, so the question is plain data again (no text becomes code). The value
//   function works on the ROWS of any cell, row, column or table, so a total is the formula of the totals (the % of the
//   sums), never the sum of the cells. Division by 0 is 0, like an empty cell of every other measure.
//   This is a new file, not a part of measures.ts: it needs `compileList`, and measures.ts stays the base measures.
// Covering test: test/analytics-formula.test.ts.
import { compileList, type Test } from './filters';
import { checkMeasure, evalBase, round1, round2 } from './measures';
import {
  BASE_KINDS,
  FORMULA_OPS,
  valOf,
  type BaseMeasure,
  type FactRow,
  type FieldDef,
  type FormulaMeasure,
  type FormulaOp,
} from './types';

/** The most `only` filters of one part. */
export const MAX_PART_FILTERS = 5;
/** The longest name of an own measure. */
export const LABEL_MAX = 80;

type Find = (key: string) => FieldDef | undefined;
interface Compiled {
  m: BaseMeasure;
  tests: Test[];
}
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Checks one part and compiles its filters; `name` is «Πρώτο» or «Δεύτερο» in the error. */
function compilePart(p: unknown, name: string, find: Find): Compiled | string {
  if (!isObj(p) || !isObj(p.m) || !(BASE_KINDS as readonly unknown[]).includes(p.m.kind))
    return 'Το «' + name + '» του μεγέθους θέλει πράξη: πλήθος, άθροισμα…';
  const m = p.m as unknown as BaseMeasure;
  const bad = checkMeasure(m, find);
  if (bad) return bad;
  if (p.only !== undefined && !Array.isArray(p.only)) return 'Το «Μόνο» του «' + name + '» θέλει λίστα φίλτρων.';
  const only = (p.only ?? []) as Parameters<typeof compileList>[0];
  if ((only?.length ?? 0) > MAX_PART_FILTERS)
    return 'Το «' + name + '» έχει πολλά φίλτρα (το πολύ ' + MAX_PART_FILTERS + ').';
  const tests = compileList(only, find);
  return typeof tests === 'string' ? tests : { m, tests };
}
/** What the operation makes of the two numbers; a division by 0 is 0. */
function join(op: FormulaOp, x: number, y: number): number {
  switch (op) {
    case 'pct':
      return y ? round1((x / y) * 100) : 0;
    case 'div':
      return y ? round2(x / y) : 0;
    case 'minus':
      return round2(x - y);
    default:
      return round2(x + y);
  }
}
/** The base measure of a part over the rows of a cell that pass its filters. */
const partValue =
  (c: Compiled) =>
  (rows: FactRow[]): number =>
    evalBase(c.m, c.tests.length ? rows.filter((r) => c.tests.every((t) => t.test(valOf(r, t.key)))) : rows);

/**
 * Checks own measure `m` against the fields found by `find` and makes its value function: the number of ANY set of rows
 * (a cell, a row, a column, the table). The error is a Greek sentence: a part with no base measure, an unknown field
 * (also in an `only` filter), a filter of the wrong type, more than `MAX_PART_FILTERS` filters, an unknown operation,
 * a name over `LABEL_MAX` characters after trim.
 * @see test/analytics-formula.test.ts
 */
export function compileFormula(m: FormulaMeasure, find: Find): { value: (rows: FactRow[]) => number } | string {
  if (!(FORMULA_OPS as readonly unknown[]).includes(m.op)) return 'Άγνωστη πράξη «' + String(m.op) + '» στο μέγεθος.';
  if (m.label !== undefined && (typeof m.label !== 'string' || m.label.trim().length > LABEL_MAX))
    return 'Το όνομα του μεγέθους είναι πολύ μεγάλο (το πολύ ' + LABEL_MAX + ' γράμματα).';
  const a = compilePart(m.a, 'Πρώτο', find);
  if (typeof a === 'string') return a;
  const b = compilePart(m.b, 'Δεύτερο', find);
  if (typeof b === 'string') return b;
  const va = partValue(a);
  const vb = partValue(b);
  return { value: (rows) => join(m.op, va(rows), vb(rows)) };
}
