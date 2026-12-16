// «Στα κελιά»: what a cell of the matrix shows, as a change of the measure of the question.
//
// Purpose: pure functions. `CELL_CHOICES`, `cellChoiceOf` (which choice the question is on), `cellChoiceOff` (the reason a
//   choice cannot be used, or undefined), `withCellChoice` (the question after the choice) and `swapGroups` («Γραμμές ⇄ Στήλες»).
// Does NOT: calculate a number (the engine does: the share, the difference from the mean and the «ανά άτομο» formula are
//   measures of the question), draw, or hold state.
// Owner layer: renderer/pages/analyses. Why: the totals of the table must be the totals the engine makes (a total of a
//   ratio is not the sum of the cells), so every choice is a different QUESTION and never a re-count on the screen.
// Covering test: test/analyses-matrix.test.ts.
import { baseOf, WHO_FIELD } from '../../../../core/analytics/measures';
import type { BaseMeasure, Measure, Query } from '../../../../core/analytics/types';
import { whatAsk } from './askWords';
import { withOp } from './edit';

/** The five choices of «Στα κελιά». */
export type CellChoice = 'number' | 'pctRow' | 'pctCol' | 'diff' | 'perPerson';
/** The label of each choice, in the order of the bar. */
export const CELL_CHOICES: { id: CellChoice; label: string }[] = [
  { id: 'number', label: 'Αριθμός' },
  { id: 'pctRow', label: '% της γραμμής' },
  { id: 'pctCol', label: '% της στήλης' },
  { id: 'diff', label: 'Διαφορά από τον μέσο όρο' },
  { id: 'perPerson', label: 'Ανά άτομο' },
];
const PER_PERSON = ' ανά άτομο';

/** The base of a «ανά άτομο» formula (a ÷ the people of the cell), or null when `m` is not that formula. */
export function perPersonBase(m: Measure): BaseMeasure | null {
  if (m.kind !== 'formula' || m.expr.t !== 'op' || m.expr.op !== 'div') return null;
  const { a, b } = m.expr;
  const people = b.t === 'leaf' && b.measure.kind === 'distinct' && b.measure.field === WHO_FIELD;
  return a.t === 'leaf' && people && !a.only?.length ? a.measure : null;
}
/** The choice the question is on; null for a measure the bar does not know («% του συνόλου», an own formula). */
export function cellChoiceOf(q: Query): CellChoice | null {
  const k = q.measure.kind;
  if (k === 'shareRow') return 'pctRow';
  if (k === 'shareCol') return 'pctCol';
  if (k === 'diffMean') return 'diff';
  if (k === 'formula') return perPersonBase(q.measure) ? 'perPerson' : null;
  return k === 'shareTotal' ? null : 'number';
}
/** The base measure behind the question, or null when it is an own formula (which has no single base). */
function baseMeasure(m: Measure): BaseMeasure | null {
  if (m.kind !== 'formula') return baseOf(m);
  return perPersonBase(m);
}
/** The reason a choice cannot be used, or undefined when it can. */
export function cellChoiceOff(q: Query, id: CellChoice): string | undefined {
  const base = baseMeasure(q.measure);
  if (!base) return 'Ο δικός σου υπολογισμός δεν αλλάζει εδώ';
  if (id === 'perPerson') {
    if (base.kind === 'distinct') return 'Τα διαφορετικά άτομα δεν έχουν «ανά άτομο»';
    return base.kind === 'count' || base.kind === 'sum' ? undefined : 'Μόνο για πλήθος ή άθροισμα';
  }
  const needsGroup = id === 'pctRow' || id === 'pctCol' || id === 'diff';
  return needsGroup && !(q.by ?? []).length ? 'Χρειάζεται χώρισμα (ανά …)' : undefined;
}
/** The question after choice `id`; the question itself when the choice is off. */
export function withCellChoice(q: Query, id: CellChoice): Query {
  const base = baseMeasure(q.measure);
  if (!base || cellChoiceOff(q, id)) return q;
  if (id === 'number') return { ...q, measure: base };
  if (id === 'perPerson') {
    const label = whatAsk({ ...q, measure: base }) + PER_PERSON;
    const people: BaseMeasure = { kind: 'distinct', field: WHO_FIELD };
    const leaf = (measure: BaseMeasure) => ({ t: 'leaf' as const, source: q.source, measure });
    const expr = { t: 'op' as const, op: 'div' as const, a: leaf(base), b: leaf(people) };
    return { ...q, measure: { kind: 'formula', expr, label } };
  }
  const op = id === 'pctRow' ? 'shareRow' : id === 'pctCol' ? 'shareCol' : 'diffMean';
  return { ...q, measure: withOp(base, op, q.source) };
}
/** The question with its two groups exchanged (rows become columns); one with fewer than two groups stays as it is. */
export function swapGroups(q: Query): Query {
  const by = q.by ?? [];
  return by.length === 2 ? { ...q, by: [by[1], by[0]] } : q;
}
