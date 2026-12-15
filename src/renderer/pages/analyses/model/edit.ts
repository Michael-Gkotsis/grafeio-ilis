// The changes the sentence makes to a question: a new source, a new operation, a group, the days, a filter.
//
// Purpose: pure functions `Query -> Query` (`newQuery`, `withSource`, `withOp`, `withNumField`, `withDim`, `withDimBy`,
//   `withRange`, `withFilter`, `withoutFilter`): each one gives a question the engine accepts (`checkQuery`) when the
//   one before was.
// Does NOT: run the question, read the state or draw anything.
// Owner layer: renderer/pages/analyses. Why: a change of «τι» must drop the groups and filters that the new source does
//   not have, or the next answer would be an error sentence; one place makes it the same for every list.
// Covering test: test/analyses-view.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { baseOf, WHO_FIELD } from '../../../../core/analytics/measures';
import type {
  BaseMeasure,
  DateBy,
  DayRange,
  Dim,
  Filter,
  Measure,
  Query,
  SourceId,
} from '../../../../core/analytics/types';
import { formulaFits } from './formula';
import { fieldOf, groupFields, numberFields, quickRange, type OpId } from './words';

/** «Νέα ανάλυση»: count the people, no group, this month up to today. */
export const newQuery = (today: ISODate): Query => ({
  source: 'people',
  range: quickRange('month', today),
  measure: { kind: 'count' },
});

const NUM_OPS: OpId[] = ['sum', 'mean', 'min', 'max', 'median'];
const isNumOp = (k: string): k is 'sum' | 'mean' | 'min' | 'max' | 'median' => (NUM_OPS as string[]).includes(k);
const isDerived = (k: string): k is 'shareRow' | 'shareCol' | 'shareTotal' | 'diffMean' =>
  k === 'shareRow' || k === 'shareCol' || k === 'shareTotal' || k === 'diffMean';

/** The number field of a measure ('' when it has none). */
export const numFieldOf = (m: Measure): string => {
  const b = baseOf(m);
  return isNumOp(b.kind) && 'field' in b ? b.field : '';
};
/** The base of a measure that a share keeps: a count, distinct or sum; anything else becomes a count. */
const shareBase = (m: Measure): BaseMeasure => {
  const b = baseOf(m);
  return b.kind === 'count' || b.kind === 'distinct' || b.kind === 'sum' ? b : { kind: 'count' };
};
/** The measure after the user picks operation `op` for `src`. A number operation takes the first number field when none was chosen. */
export function withOp(m: Measure, op: OpId, src: SourceId): Measure {
  if (op === 'formula') return m.kind === 'formula' ? m : { kind: 'count' };
  if (op === 'count') return { kind: 'count' };
  if (op === 'distinct') return { kind: 'distinct', field: WHO_FIELD };
  if (isNumOp(op)) {
    const keep = numFieldOf(m);
    const field = keep && fieldOf(src, keep) ? keep : (numberFields(src)[0]?.key ?? '');
    return { kind: op, field };
  }
  if (!isDerived(op)) return { kind: 'count' };
  // a «% της γραμμής» of a sum keeps the sum; of a mean it is a share of the count
  return op === 'diffMean' ? { kind: op, of: baseOf(m) } : { kind: op, of: shareBase(m) };
}
/** The measure with another number field (sum, mean, min, max, median). */
export const withNumField = (m: Measure, key: string): Measure => (isNumOp(m.kind) ? { kind: m.kind, field: key } : m);

/** The question for another source: keeps the groups, filters and operation that the source still has. */
export function withSource(q: Query, src: SourceId, all: boolean): Query {
  const allowed = new Set(groupFields(src, all).map((f) => f.key));
  const by = (q.by ?? []).filter((d) => allowed.has(d.field));
  const filters = (q.filters ?? []).filter((f) => fieldOf(src, f.field));
  const b = baseOf(q.measure);
  const keepNum = 'field' in b && b.field !== WHO_FIELD && !!fieldOf(src, b.field);
  // an own measure stays only when the new source has every field it reads
  const keep =
    q.measure.kind === 'formula' ? formulaFits(q.measure, src) : b.kind === 'count' || b.kind === 'distinct' || keepNum;
  const measure: Measure = keep ? q.measure : { kind: 'count' };
  return { source: src, range: q.range, measure, ...(by.length ? { by } : {}), ...(filters.length ? { filters } : {}) };
}

/** The question with group number `i` (0 or 1) set to field `key` ('' = none). A second group needs a first one. */
export function withDim(q: Query, i: 0 | 1, key: string): Query {
  if (i === 1 && !(q.by ?? []).length) return q;
  const by = [...(q.by ?? [])];
  const def = key ? fieldOf(q.source, key) : undefined;
  if (!key || !def) by.splice(i, 1);
  else by[i] = def.type === 'date' ? { field: key, by: by[i]?.field === key ? by[i].by : 'day' } : { field: key };
  const next = by.filter((d): d is Dim => !!d);
  const { by: _old, ...rest } = q;
  return next.length ? { ...rest, by: next } : rest;
}
/** The cut of the date group number `i`. */
export function withDimBy(q: Query, i: 0 | 1, by: DateBy): Query {
  const dims = (q.by ?? []).map((d, k) => (k === i ? { ...d, by } : d));
  return { ...q, by: dims };
}
/** The question for another range of days. */
export const withRange = (q: Query, range: DayRange): Query => ({ ...q, range });
/** The question with filter `f` added; an older filter of the same field goes (one filter for each field). */
export function withFilter(q: Query, f: Filter): Query {
  return { ...q, filters: [...(q.filters ?? []).filter((x) => x.field !== f.field), f] };
}
/** The question without filter number `i`. */
export function withoutFilter(q: Query, i: number): Query {
  const filters = (q.filters ?? []).filter((_, k) => k !== i);
  const { filters: _old, ...rest } = q;
  return filters.length ? { ...rest, filters } : rest;
}
