// The cadre as members of the lines of a table.
//
// Purpose: `countedPeople` = the soldiers and the cadre of the reference day; the ids that say who is a cadre member.
// Does NOT: count a column (countPeople.ts).
// Owner layer: core/tableview (pure). Apart from countPeople.ts so that ctx.ts does not import the columns.
// Why: a cadre member is a member of a line with a negative id (soldier ids are positive), so totals, groups and lists
//   count him with no second code path.
// Covering test: test/tableview-count.test.ts.
import { cadreOn } from '../people/strengthDay';
import { cadreDay, cadreMembersOn } from '../cadre/cadreDay';
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';

/** Ids at or below this are cadre the office keeps only as a number. */
const NAMELESS = -1_000_000;

export const isNameless = (id: number): boolean => id <= NAMELESS;

export const namelessIds = (n: number): number[] => Array.from({ length: n }, (_, i) => NAMELESS - i);

/** The fixed total of the cadre of an office with no list of names; 0 when it has names. */
export function namelessTotal(s: AppState, d: ISODate): number {
  if (s.cadreList?.some((c) => cadreOn(c, d))) return 0;
  return cadreDay(s, d).fixedTotal;
}

/**
 * The cadre as members of the lines of a table on the reference day. They carry only what a line needs (id, rank,
 * name): every column that looks at more has no cadre rule.
 */
export function countedPeople(s: AppState, ref: ISODate, soldiers: Person[]): Person[] {
  const at = new Map((s.cadreList || []).map((m, i) => [m.id, i]));
  const named = cadreMembersOn(s, ref).map(
    (m) => ({ id: -(at.get(m.c.id)! + 1), rank: m.c.rank, last: m.c.last, first: m.c.first }) as Person,
  );
  const nameless = namelessIds(namelessTotal(s, ref)).map((id) => ({ id, rank: '', last: '', first: '' }) as Person);
  return [...soldiers, ...named, ...nameless];
}
