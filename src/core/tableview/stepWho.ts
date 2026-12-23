// The list behind a number that folds many days (a row of a week or a month, or a split day column).
//
// Purpose: `foldList` = each man of the days once, with his number of days.
// Does NOT: list one day (whoDay.ts) or numbers with no people.
// Owner layer: core/tableview (pure).
// Why: only a set of people can be listed honestly over many days; a plain number has no list.
// Covering test: test/tableview-time.test.ts.
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { fmtNum } from './fmt';
import { combineDays, roundMean } from './overDays';
import { dayList } from './whoDay';
import type { Listed, WhoRow } from './whoCommon';

const MEAN_NOTE = 'Ο αριθμός είναι ο μέσος όρος των ημερών του διαστήματος';

/**
 * The list of the day column `col` over `days` for `members` (null = everybody); null when there is no honest list
 * (the number is not of people, or the column does not fold).
 */
export function foldList(c: Ctx, col: ColDef, days: ISODate[], members: Person[] | null): Listed | null {
  if (!col.day || col.val !== 'set' || !days.length) return null;
  if (days.length === 1) return dayList(c, col, days[0], members);
  const rule = col.overDays ?? 'mean';
  if (rule === 'none') return null;
  const lists = days.map((d) => dayList(c, col, d, members)!);
  const men = new Map<string, { row: WhoRow; days: number }>();
  for (const l of lists)
    for (const row of l.rows) {
      const key = row.pid !== undefined ? 'p' + row.pid : row.cid !== undefined ? 'c' + row.cid : row.name;
      const got = men.get(key);
      if (got) got.days += 1;
      else men.set(key, { row, days: 1 });
    }
  const rows = [...men.values()].map(({ row, days: n }) => ({ ...row, cells: [row.cells[0] ?? '', fmtNum(n)] }));
  return {
    heads: ['Θάλαμος', 'Μέρες'],
    rows,
    n: roundMean(
      combineDays(
        lists.map((l) => l.n),
        rule,
      ),
    ) as number,
    ...(rule === 'mean' ? { note: MEAN_NOTE } : {}),
  };
}
