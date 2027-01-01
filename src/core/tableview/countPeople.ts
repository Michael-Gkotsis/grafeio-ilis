// The cadre inside a table: who they are as members of a line, their sets of a day, their groups and their lines.
//
// Purpose: `valueOn` (the number of a day column for the people the table counts), `countedSplit`,
//   `blindOn` / `blindAmong` (an office with numbers of cadre but no names), `cadreLines` («Ποιοι είναι»).
// Does NOT: say which columns have a cadre rule (count.ts) or count a cadre member by its own rule (`cadreMembersOn`
//   does, the code of «Δύναμη › Στελέχη»).
// Owner layer: core/tableview (pure).
// Why: a cadre member has a negative id (countBase.ts), so the sets, groups and lists of a table also hold him.
// Covering test: test/tableview-count.test.ts.
import { cadreMembersOn, memberName, type CadreMember } from '../cadre/cadreDay';
import { dutyCfgOf } from '../cadre/dutyCfg';
import { dutyIndex } from '../cadre/dutyCount';
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { ColDef, DayVal } from './colDef';
import { cadreRuleOf } from './count';
import { isNameless, namelessIds, namelessTotal } from './countBase';
import type { Ctx, DayCtx } from './ctx';
import { splitBy, type Group } from './groups';
import type { WhoRow } from './whoCommon';
import type { GroupKey } from './types';

/** The id of the one line «Στελέχη» in a table of groups other than ranks. */
const CADRE_GROUP = '$cadre';

const places = (c: Ctx): Map<string, number> =>
  c.once('cadre:at', () => new Map((c.s.cadreList || []).map((m, i) => [m.id, i])));

const idOf = (c: Ctx, m: CadreMember): number => -(places(c).get(m.c.id)! + 1);

const membersOn = (day: DayCtx): CadreMember[] => day.once('cadre', () => cadreMembersOn(day.c.s, day.d));

/** True when the number of `colId` on day `d` is not known: the office has cadre but not who they are. */
export const blindOn = (c: Ctx, colId: string, d: ISODate): boolean =>
  !!c.counted && colId !== 'str.total' && namelessTotal(c.s, d) > 0;

/** True when the number of `colId` among `members` is not known. */
export const blindAmong = (colId: string, members: Person[]): boolean =>
  colId !== 'str.total' && members.some((p) => isNameless(p.id));

function cadreIds(day: DayCtx, colId: string): number[] {
  const rule = cadreRuleOf(colId);
  if (!rule) return [];
  const nameless = colId === 'str.total' ? namelessIds(namelessTotal(day.c.s, day.d)) : [];
  const named = membersOn(day).filter((m) => rule(m, day.c.s, day.d));
  return [...named.map((m) => idOf(day.c, m)), ...nameless];
}

/** The value of a day column on day `d` for the people the table counts. */
export function valueOn(c: Ctx, col: ColDef, d: ISODate): DayVal {
  const day = c.day(d);
  if (!c.counted) return col.day!(day);
  // a column of today only has no number on another day, for the cadre too
  if (col.now && d !== c.when.today) return { num: null };
  return day.once('count:' + col.id, () => {
    const soldiers = c.counted === 'all' ? col.day!(day) : null;
    if (soldiers && !('set' in soldiers)) return soldiers;
    return { set: new Set([...(soldiers?.set ?? []), ...cadreIds(day, col.id)]) };
  });
}

/** `splitBy` with the cadre: by rank in their own ranks, by every other key one group «Στελέχη» at the end. */
export function countedSplit(c: Ctx, key: GroupKey, people: Person[]): Group[] {
  if (!c.counted) return splitBy(c.s, key, people);
  const grouped = (p: Person) => (key === 'rank' ? !isNameless(p.id) : p.id > 0);
  const rest = people.filter((p) => !grouped(p));
  const groups = splitBy(c.s, key, people.filter(grouped));
  return rest.length ? [...groups, { id: CADRE_GROUP, label: 'Στελέχη', members: rest }] : groups;
}

/** The duties of a member on a day, in words. */
function dutiesOf(s: AppState, cid: string, d: ISODate): string {
  const day = dutyIndex(s).get(cid)?.get(d);
  if (!day) return '';
  const services = dutyCfgOf(s.settings).groups.flatMap((g) => g.services);
  const roster = day.roster.map((r) => services.find((x) => x.id === r.svc)?.name || r.svc);
  return [...new Set([...roster, ...day.seat.map((x) => x.label)])].join(', ');
}

/**
 * The lines of «Ποιοι είναι» for the cadre among `ids`: rank and name, no room, and the reason when the list has that
 * column. The cadre with no name have no line.
 */
export function cadreLines(c: Ctx, colId: string, d: ISODate, ids: number[], reason: boolean): WhoRow[] {
  const wanted = new Set(ids);
  return membersOn(c.day(d))
    .filter((m) => wanted.has(idOf(c, m)))
    .map((m) => {
      const why = colId === 'duty.men' ? dutiesOf(c.s, m.c.id, d) : m.reason;
      return { cid: m.c.id, name: memberName(m.c), cells: ['—', ...(reason ? [why] : [])] };
    });
}

/** How many of `ids` the office keeps only as a number. */
export const namelessIn = (ids: number[]): number => ids.filter(isNameless).length;
