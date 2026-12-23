// The questions a «Πίνακας ατόμων» asks the engine: who goes in, the person fields, and a number for each person.
//
// Purpose: pure `peopleAsks(def)` gives the list of `Query` in the order they are asked, and `askKey` (the text a query is
//   kept under). Who goes in = one question for each group of conditions (the union is made in peopleTable.ts: the engine
//   filters stay AND only). A person field = the question «count by that field» (the people behind each group are the
//   values). A number = the source cut by the hidden group `$who`; an own field = the trial question of the field.
// Does NOT: ask the worker (renderer usePeopleTable.ts) or join the answers (peopleTable.ts).
// Owner layer: core/analytics (pure). Why: every number of the table comes from the SAME engine as the answer page, over
//   the days of the table; a column added later asks only its own question.
// Covering tests: test/analytics-people.test.ts, test/analytics-paper.test.ts.
import type { Query } from './types';
import { trialQueries } from './trialQueries';
import type { PeopleCol, PeopleDef } from './peopleDef';

const WHO = [{ field: '$who' }];
/** The text a question is kept under (a question is plain data). */
export const askKey = (q: Query): string => JSON.stringify(q);

/** The question that makes the people of group `g` of conditions (one row for each person, keyed `p:<id>` / `c:<id>`). */
export const groupAsk = (d: PeopleDef, g: number): Query => ({
  source: d.source,
  range: d.range,
  ...(d.groups[g]?.length ? { filters: d.groups[g] } : {}),
  by: WHO,
  measure: { kind: 'count' },
});
/** The groups of conditions that count: an empty group (just added, no «όρος» yet) would take in everyone, so it is
 *  left out while another group has conditions; with no condition anywhere the first group = every person. */
export function liveGroups(d: PeopleDef): number[] {
  const full = d.groups.flatMap((x, g) => (x.length ? [g] : []));
  return full.length ? full : [0];
}
/** The question of person field `field`: the groups are its values and `who` holds the people of each. */
export const fieldAsk = (d: PeopleDef, field: string): Query => ({
  source: d.source,
  range: d.range,
  by: [{ field }],
  measure: { kind: 'count' },
});
/** The question of column `c` (a number or an own field), cut by the person; null for a person field. */
export function colAsk(d: PeopleDef, c: PeopleCol): Query | null {
  if (c.kind === 'num') {
    return {
      source: c.source,
      range: d.range,
      ...(c.only?.length ? { filters: c.only } : {}),
      by: WHO,
      measure: c.measure,
    };
  }
  return c.kind === 'own' ? trialQueries(c.expr, 'person', c.label, d.range).main : null;
}
/** The person fields the table reads: the columns' and the group field, once each. */
export const fieldsNeeded = (d: PeopleDef): string[] => [
  ...new Set([...d.cols.flatMap((c) => (c.kind === 'field' ? [c.field] : [])), ...(d.groupBy ? [d.groupBy] : [])]),
];

/** Every question of the table, in the order it is asked: the people first, then the fields, then the numbers. */
export function peopleAsks(d: PeopleDef): Query[] {
  const people = d.only ? [] : liveGroups(d).map((g) => groupAsk(d, g));
  const fields = fieldsNeeded(d).map((f) => fieldAsk(d, f));
  const numbers = d.cols.flatMap((c) => {
    const q = colAsk(d, c);
    return q ? [q] : [];
  });
  return [...people, ...fields, ...numbers];
}
