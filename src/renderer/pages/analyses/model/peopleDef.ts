// The definition of a «Πίνακας ατόμων»: who goes in, which columns, the groups and the order; the ready number columns.
//
// Purpose: `PeopleDef` (plain data: the source, the days, the groups of conditions joined with «Ή», the columns, the group
//   field, the order, the bar), `PeopleCol` (a person field, a number per person from another source, or an own field «ανά
//   άτομο»), `defaultPeople`, `numCatalog` (the ready number columns of a source), `fieldChoices` (the person fields a column
//   may show) and `peopleFromCell` («Άνοιξε ως πίνακα ατόμων» of the list «Ποιοι είναι»).
// Does NOT: ask the worker (peopleAsk.ts, usePeopleTable.ts), join the answers (peopleTable.ts), change a definition (peopleEdit.ts) or draw.
// Owner layer: renderer/pages/analyses. Why: the table is made ONLY from ordinary engine questions (`Query`), so this
//   definition holds the parts of those questions and never a number. «Τελευταία υπηρεσία» is not offered: the engine finds
//   the biggest of a number field only, not the latest of a date.
// Covering test: test/analyses-people.test.ts.
import type {
  BaseMeasure,
  DayRange,
  FieldDef,
  Filter,
  Query,
  SourceId,
  Table,
  Term,
} from '../../../../core/analytics/types';
import { SOURCES } from '../../../../core/analytics/sources';
import { whoKeysOf, type Cell } from './view';
import type { Look } from './fieldTrial';

/** The people of the table: soldiers or cadre. */
export type PeopleSource = 'people' | 'cadre';
/** The id of the column «Βαθμός και όνομα» (always first, always there). */
export const NAME_COL = 'name';

/** A column after the name. */
export type PeopleCol =
  | { id: string; kind: 'field'; field: string }
  | { id: string; kind: 'num'; label: string; unit: string; source: SourceId; measure: BaseMeasure; only?: Filter[] }
  | { id: string; kind: 'own'; label: string; expr: Term; look?: Look };
/** The order of the rows: by a column (`NAME_COL` or the id of a column) up or down. */
export interface PeopleOrder {
  col: string;
  dir: 'asc' | 'desc';
}
/** The table. `groups` = groups of conditions: a person goes in when he fits ALL the conditions of ANY group (group 0 first). */
export interface PeopleDef {
  source: PeopleSource;
  range: DayRange;
  groups: Filter[][];
  /** Only these people (from «Άνοιξε ως πίνακα ατόμων»); the conditions wait until it is taken out. */
  only?: string[];
  cols: PeopleCol[];
  /** The person field the rows are grouped by, or null. */
  groupBy: string | null;
  order: PeopleOrder | null;
  /** The id of the number column that has a bar inside its cells, or null. */
  bar: string | null;
}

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
export const fieldChoices = (src: PeopleSource, all: boolean): FieldDef[] =>
  SOURCES[src].fields.filter((f) => f.type !== 'num' && (all || f.key !== 'office'));
/** The column of person field `field`. */
export const fieldCol = (field: string): PeopleCol => ({ id: 'f:' + field, kind: 'field', field });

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

const CADRE_SOURCES: SourceId[] = ['cadre', 'cadreAbs', 'cadreDuties'];
/**
 * The table of the people behind a cell of an answer (the button «Άνοιξε ως πίνακα ατόμων»): the same days, the soldiers
 * or the cadre by the keys of the cell, and only those people. The conditions of the old question are not carried: they
 * are already in the people list, and it stays exact.
 */
export function peopleFromCell(q: Query, t: Table, c: Cell): PeopleDef {
  const source: PeopleSource = CADRE_SOURCES.includes(q.source) ? 'cadre' : 'people';
  const prefix = source === 'cadre' ? 'c:' : 'p:';
  return { ...defaultPeople(source, q.range), only: whoKeysOf(t, c).filter((k) => k.startsWith(prefix)) };
}
