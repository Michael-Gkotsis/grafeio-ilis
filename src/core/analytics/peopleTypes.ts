// The shapes of a «Πίνακας ατόμων» definition, with no code.
//
// Purpose: `PeopleSource`, `PeopleCol`, `PeopleOrder`, `PeopleDef` (plain data: the source, the days, the groups of conditions
//   joined with «Ή», the columns, the group field, the order, the bar).
// Does NOT: hold a function (peopleDef.ts has the ready columns and the defaults).
// Owner layer: core/analytics (pure). Why: a form of «Έντυπα» keeps such a definition inside `Settings`, so `core/model` must be
//   able to name the type without importing the sources (that would be an import loop).
// Covering test: test/analytics-people.test.ts.
import type { BaseMeasure, DayRange, Filter, SourceId, Term } from './types';
import type { Look } from './numFmt';

/** The people of the table: soldiers or cadre. */
export type PeopleSource = 'people' | 'cadre';
/** The id of the column «Βαθμός και όνομα» (always first, always there). */
export const NAME_COL = 'name';

/** A column after the name. */
export type PeopleCol =
  | { id: string; kind: 'field'; field: string; label?: string } // `label` = the name of an own field of the cards (`of:`), whose key says nothing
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
