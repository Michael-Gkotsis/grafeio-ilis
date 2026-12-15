// The 8 filters of a question, checked and turned into a test of one value.
//
// Purpose: `compileFilter` (checks the field and the values, gives `(value) => boolean`).
// Does NOT: read rows (query.ts) or build a pattern from the user's text: `hasText` is a plain substring test after
//   `normGreek`, never a RegExp.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a filter comes from the screen or a saved question, so its field and values are checked against the type of
//   the field before any row is read.
// Covering test: test/analytics-query.test.ts.
import { normGreek } from '../lib/text';
import type { FieldDef, Filter, Val } from './types';

/** The result of checking a filter: the test, or a Greek sentence. */
export type Compiled = { ok: true; test: (v: Val | undefined) => boolean } | { ok: false; error: string };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const bad = (error: string): Compiled => ({ ok: false, error });
const same = (a: Val | undefined, b: Val): boolean => {
  const x = a ?? null;
  const y = b ?? null;
  return x === null || y === null ? x === y : String(x) === String(y);
};
/** Does `x` suit the field type (a number for `num`, an ISO day for `date`)? */
const suits = (def: FieldDef, x: unknown): boolean =>
  def.type === 'num'
    ? typeof x === 'number' && Number.isFinite(x)
    : def.type === 'date'
      ? typeof x === 'string' && ISO.test(x)
      : true;

/** Checks filter `f` against the field `def` and makes its test. */
export function compileFilter(f: Filter, def: FieldDef): Compiled {
  switch (f.op) {
    case 'is':
      return { ok: true, test: (v) => same(v, f.value) };
    case 'isNot':
      return { ok: true, test: (v) => !same(v, f.value) };
    case 'oneOf':
    case 'noneOf': {
      if (!Array.isArray(f.values)) return bad('Το φίλτρο «' + f.op + '» θέλει λίστα τιμών.');
      const want = f.op === 'oneOf';
      return { ok: true, test: (v) => f.values.some((x) => same(v, x)) === want };
    }
    case 'atLeast':
    case 'atMost':
    case 'between': {
      if (def.type !== 'num' && def.type !== 'date')
        return bad('Το πεδίο «' + def.label + '» δεν είναι αριθμός ή ημερομηνία.');
      const ends = f.op === 'between' ? [f.lo, f.hi] : [f.value];
      if (!ends.every((x) => suits(def, x))) return bad('Λάθος τιμή στο φίλτρο του πεδίου «' + def.label + '».');
      const lo = f.op === 'atMost' ? undefined : f.op === 'between' ? f.lo : f.value;
      const hi = f.op === 'atLeast' ? undefined : f.op === 'between' ? f.hi : f.value;
      return {
        ok: true,
        test: (v) =>
          v != null && typeof v !== 'boolean' && (lo === undefined || v >= lo) && (hi === undefined || v <= hi),
      };
    }
    case 'hasText': {
      if (def.type !== 'cat')
        return bad('Η αναζήτηση κειμένου θέλει πεδίο με λίστα τιμών («' + def.label + '» δεν είναι).');
      const t = normGreek(f.text);
      return { ok: true, test: (v) => v != null && normGreek(v).includes(t) };
    }
  }
  return bad('Άγνωστο φίλτρο.');
}

/** A compiled filter with the key of the field it reads. */
export interface Test {
  key: string;
  test: (v: Val | undefined) => boolean;
}
/**
 * Checks a list of filters against the fields found by `find` and compiles them; the Greek error of the first bad one.
 * Shared by the filters of a question and the `only` of the two parts of an own measure.
 */
export function compileList(
  filters: Filter[] | undefined,
  find: (key: string) => FieldDef | undefined,
): Test[] | string {
  const tests: Test[] = [];
  for (const f of filters || []) {
    const def = find(f.field);
    if (!def) return 'Άγνωστο πεδίο «' + String(f.field) + '» στο φίλτρο.';
    const c = compileFilter(f, def);
    if (!c.ok) return c.error;
    tests.push({ key: def.key, test: c.test });
  }
  return tests;
}
