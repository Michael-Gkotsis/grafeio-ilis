// «Πόσοι έκαναν 0, 1, 2, 3, 4+…»: the buckets of a number for each person.
//
// Purpose: pure `distAsks(q)` (the two questions that make it: the number cut by the hidden group `$who`, and the people of the
//   strength who could have it) and `distOf(person, people)` (the buckets as a `Table` of one column, with the people behind each
//   bucket, so a press on a bar goes to «Ποιοι είναι»).
// Does NOT: ask the worker (useDist.ts) or draw (ui/Charts.tsx).
// Owner layer: renderer/pages/analyses. Why: the engine counts rows, not people with n rows; the same question cut by `$who` gives
//   one number for each person (the way «Ανά άτομο» and the «Πίνακας ατόμων» do it), and the people of the strength with no row
//   are the bucket 0. When the population cannot be known exactly, bucket 0 is left out and the note says so.
// Covering test: test/analyses-chart-kinds.test.ts.
import { CADRE_FIELDS, PERSON_FIELDS } from '../../../../core/analytics/personFields';
import type { Filter, Query, Table } from '../../../../core/analytics/types';

/** The most columns of the chart. */
export const MAX_BUCKETS = 8;
/** The note when the 0 bucket is not drawn. */
export const NO_ZERO_NOTE = 'Χωρίς όσους έκαναν 0.';
const WHO = [{ field: '$who' }];
const CADRE: string[] = ['cadre', 'cadreAbs', 'cadreDuties'];

/** The two questions of a distribution; `people` is null when the source has no list of people to count the zeros from. */
export interface DistAsks {
  person: Query;
  people: Query | null;
}
/** The questions for `q` (no group, count or sum, a source with people; `noFitMore` decides that first). */
export function distAsks(q: Query): DistAsks {
  const cadre = CADRE.includes(q.source);
  const fields = new Set((cadre ? CADRE_FIELDS : PERSON_FIELDS).map((f) => f.key));
  // why: only the conditions about the PERSON (room, rank…) say who could have the number; «filled» or «cat» are about the rows
  const only: Filter[] = (q.filters ?? []).filter((f) => fields.has(f.field));
  const person: Query = { ...q, by: WHO };
  const people: Query = {
    source: cadre ? 'cadre' : 'people',
    range: q.range,
    ...(only.length ? { filters: only } : {}),
    by: WHO,
    measure: { kind: 'count' },
  };
  return { person, people };
}

/** The buckets: label, the people in it, and whether it is the last «N+» one. */
export interface Bucket {
  label: string;
  keys: string[];
}
/** A distribution: the buckets as a one-column table and the note under the chart. */
export interface Dist {
  table: Table;
  note: string | null;
  /** The people counted (the ones in a bucket). */
  people: number;
}

const keyOf = (t: Table, i: number): string => t.rows[i].key;
const countOf = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

/**
 * The buckets of the number of each person.
 * @param person - the answer cut by `$who`: a row for each person that has the number, one column
 * @param people - the answer of the people of the strength (rows = people), or null when they cannot be listed: no 0 bucket then
 * @param max - the most columns: buckets 0…max-2 and «max-1+» when the biggest number is higher
 */
export function distOf(person: Table, people: Table | null, max = MAX_BUCKETS): Dist {
  const valued = person.rows.flatMap((r, i) =>
    r.key ? [{ key: keyOf(person, i), v: countOf(person.cells[i][0] ?? 0) }] : [],
  );
  const has = new Set(valued.map((x) => x.key));
  const zeros = people ? people.rows.filter((r) => r.key && !has.has(r.key)).map((r) => r.key) : [];
  const all = [...valued, ...zeros.map((key) => ({ key, v: 0 }))];
  const first = people ? 0 : 1;
  const top = Math.max(first, ...all.map((x) => x.v));
  // why: at most `max` columns: the last one gathers everything from its number up
  const last = top - first + 1 > max ? first + max - 1 : top;
  const open = top > last;
  const buckets: Bucket[] = Array.from({ length: last - first + 1 }, (_, k) => ({
    label: String(first + k),
    keys: [],
  }));
  for (const x of all) {
    if (x.v < first) continue;
    const at = Math.min(x.v, last) - first;
    buckets[at].keys.push(x.key);
  }
  if (open) buckets[buckets.length - 1].label = last + '+';
  const counts = buckets.map((b) => b.keys.length);
  const total = counts.reduce((a, b) => a + b, 0);
  const table: Table = {
    cols: [{ key: '', label: 'Άτομα' }],
    rows: buckets.map((b, k) => ({ key: 'b' + (first + k), label: b.label })),
    cells: counts.map((c) => [c]),
    ids: buckets.map((b) => [b.keys]),
    who: buckets.map((b) => [b.keys]),
    rowTotals: counts,
    colTotals: [total],
    total,
    missing: [],
  };
  return { table, note: people ? null : NO_ZERO_NOTE, people: total };
}
