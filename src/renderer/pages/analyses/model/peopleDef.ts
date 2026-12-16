// The definition of a «Πίνακας ατόμων» (it now lives in core/analytics/peopleDef.ts, shared with the paper); the page keeps the
// button «Άνοιξε ως πίνακα ατόμων».
//
// Purpose: re-exports the core definition and adds `peopleFromCell`.
// Does NOT: hold the definition itself.
// Owner layer: renderer/pages/analyses. Why: `peopleFromCell` reads a pressed cell (`Cell`), which is a screen idea.
// Covering test: test/analyses-people.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import { defaultPeople, type PeopleDef, type PeopleSource } from '../../../../core/analytics/peopleDef';
import { whoKeysOf, type Cell } from './view';

export * from '../../../../core/analytics/peopleDef';

const CADRE_SOURCES: Query['source'][] = ['cadre', 'cadreAbs', 'cadreDuties'];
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
