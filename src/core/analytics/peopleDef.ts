// The definition of a «Πίνακας ατόμων»: who goes in, which columns, the groups and the order; the ready number columns.
//
// Purpose: `PeopleDef` (plain data: the source, the days, the groups of conditions joined with «Ή», the columns, the group
//   field, the order, the bar), `PeopleCol` (a person field, a number per person from another source, or an own field «ανά
//   άτομο»), `defaultPeople`, `numCatalog` (the ready number columns of a source), `fieldChoices` (the person fields a column
//   may show).
// Does NOT: ask the worker (renderer usePeopleTable.ts), join the answers (peopleTable.ts), change a definition (peopleEdit.ts) or draw.
// Owner layer: core/analytics (pure; the page keeps `peopleFromCell`). Why: the table is made ONLY from ordinary engine questions (`Query`), so this
//   definition holds the parts of those questions and never a number. «Τελευταία υπηρεσία» is not offered: the engine finds
//   the biggest of a number field only, not the latest of a date.
// Covering tests: test/analytics-people.test.ts, test/analytics-paper.test.ts.
import type { BaseMeasure, DayRange, FieldDef, Filter, SourceId } from './types';
import { SOURCES } from './sources';
import type { PeopleCol, PeopleDef, PeopleSource } from './peopleTypes';

export * from './peopleTypes';

/** A ready number column and its group. */
export interface NumChoice {
  col: Extract<PeopleCol, { kind: 'num' }>;
  note?: string;
}
const num = (
  id: string,
  label: string,
  unit: string,
  source: SourceId,
  measure: BaseMeasure,
  only?: Filter[],
): NumChoice => ({ col: { id: 'n:' + id, kind: 'num', label, unit, source, measure, ...(only ? { only } : {}) } });
const is = (field: string, value: boolean | string): Filter => ({ op: 'is', field, value });
const CATALOG: Record<PeopleSource, NumChoice[]> = {
  people: [
    num('duties', 'Υπηρεσίες (πλήθος)', 'υπηρεσίες', 'duties', { kind: 'count' }, [is('filled', true)]),
    num('dutiesHol', 'ΣΚ υπηρεσίες', 'υπηρεσίες ΣΚ', 'duties', { kind: 'count' }, [
      is('filled', true),
      is('holiday', true),
    ]),
    num('leave', 'Μέρες άδειας', 'μέρες άδειας', 'status', { kind: 'sum', field: 'days' }, [is('cat', 'Άδειες')]),
    num('medical', 'Μέρες ιατρικού', 'μέρες ιατρικού', 'status', { kind: 'sum', field: 'days' }, [
      is('cat', 'Ιατρικά'),
    ]),
    num('exits', 'Έξοδοι (πλήθος)', 'έξοδοι', 'exits', { kind: 'count' }),
  ],
  cadre: [
    num('cduties', 'Υπηρεσίες (πλήθος)', 'υπηρεσίες', 'cadreDuties', { kind: 'count' }),
    num('cabs', 'Μέρες απουσίας', 'μέρες απουσίας', 'cadreAbs', { kind: 'sum', field: 'days' }),
  ],
};
/** The ready number columns of a source of people, in the order of the list. */
export const numCatalog = (src: PeopleSource): NumChoice[] => CATALOG[src];
/** The person fields a column may show: lists, yes-no and dates (a number field cannot be a group, so it is not offered). */
export const fieldChoices = (src: PeopleSource, all: boolean, own: readonly FieldDef[] = []): FieldDef[] => [
  ...SOURCES[src].fields.filter((f) => f.type !== 'num' && (all || f.key !== 'office')),
  ...(all ? [] : own), // L3.8: «Δικά μου πεδία» (both people sources have a person; «Όλη η Μονάδα» has none)
];
/** The column of person field `field`. */
export const fieldCol = (field: string, label?: string): PeopleCol => ({
  id: 'f:' + field,
  kind: 'field',
  field,
  ...(label ? { label } : {}),
});

/** The table that «Ποιοι…» of the start page opens: the people by room, with the duties of the days and a bar on them. */
export function defaultPeople(source: PeopleSource, range: DayRange): PeopleDef {
  const duties = CATALOG[source][0].col;
  return {
    source,
    range,
    groups: [[]],
    cols: [fieldCol(source === 'people' ? 'room' : 'role'), duties],
    groupBy: source === 'people' ? 'room' : null,
    order: { col: duties.id, dir: 'desc' },
    bar: duties.id,
  };
}
