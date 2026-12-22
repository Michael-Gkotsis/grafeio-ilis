// The rows of each kind of table.
//
// Purpose: `rowsOf` = day, person, group or office rows with their cells (not sorted, not closed).
// Does NOT: compute the closing lines or the summary.
// Owner layer: core/tableview (pure).
// Why: the person rows keep their group lines above them.
// Covering test: test/tableview-run.test.ts.
import { collator } from '../lib/text';
import { isHol, holOf } from '../duty/holidays';
import { isWeekend, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import { roomWord } from '../model/roomNames';
import { unitWordsOf } from '../model/unit';
import { dayCell, membersCell, personCell } from './cells';
import type { Ctx } from './ctx';
import { canSplit, splitBy, type Group } from './groups';
import { unplanned } from './looks';
import { daysIn } from './period';
import { fmtDayName } from './fmt';
import type { ColDef } from './colDef';
import type { DayTag, GroupKey, RowSpec, TRow } from './types';

function tagOf(c: Ctx, d: ISODate): DayTag | undefined {
  if (d === c.when.today) return 'today';
  if (holOf(c.s.settings, d) != null) return 'holiday';
  if (isWeekend(d) || isHol(c.s.settings, d)) return 'weekend';
  return undefined;
}

const dayRows = (c: Ctx, cols: ColDef[]): TRow[] =>
  daysIn(c.period.from, c.period.to).map((d) => {
    const tag = tagOf(c, d);
    return {
      key: d,
      label: fmtDayName(d),
      kind: 'row',
      cells: cols.map((col) => dayCell(c, col, d)),
      ...(tag ? { tag } : {}),
      ...(d > c.when.today ? { future: true as const } : {}),
      ...(unplanned(c.day(d)) ? { unplanned: true as const } : {}),
    };
  });

const byName = (a: Person, b: Person) => collator.compare(a.last, b.last) || collator.compare(a.first, b.first);

function personRow(c: Ctx, cols: ColDef[], p: Person): TRow {
  return {
    key: 'p' + p.id,
    label: (p.last + ' ' + p.first).trim(),
    short: p.last + (p.first ? ' ' + p.first.charAt(0) + '.' : ''),
    room: roomWord(c.s.settings, p.room, ''),
    pid: p.id,
    kind: 'row',
    cells: cols.map((col) => personCell(c, col, p)),
  };
}

const groupRow = (c: Ctx, cols: ColDef[], g: Group): TRow => ({
  key: 'g:' + g.id,
  label: g.label,
  kind: 'group',
  n: g.members.length,
  cells: cols.map((col) => membersCell(c, col, g.members, 'group')),
});

/** A person table: the soldiers by name, under a line for each group when `under` can split. */
function personRows(c: Ctx, cols: ColDef[], under: GroupKey | undefined): { head?: TRow; rows: TRow[] }[] {
  const sorted = [...c.base].sort(byName);
  if (!under || !canSplit(c.s, under)) return [{ rows: sorted.map((p) => personRow(c, cols, p)) }];
  return splitBy(c.s, under, sorted).map((g) => ({
    head: groupRow(c, cols, g),
    rows: g.members.map((p) => personRow(c, cols, p)),
  }));
}

/** A group table: one row for each group (one row for everybody when the unit cannot split). */
function groupRows(c: Ctx, cols: ColDef[], key: GroupKey): TRow[] {
  if (!canSplit(c.s, key)) return [{ ...groupRow(c, cols, { id: '', label: 'Όλοι', members: c.base }), kind: 'row' }];
  return splitBy(c.s, key, c.base).map((g) => ({ ...groupRow(c, cols, g), kind: 'row' }));
}

const officeRows = (c: Ctx, cols: ColDef[]): TRow[] => [
  {
    key: 'office',
    label: unitWordsOf(c.s.settings).all,
    kind: 'row',
    n: c.base.length,
    cells: cols.map((col) => membersCell(c, col, c.base, 'office')),
  },
];

/** The blocks of rows of a table: each block may have a group line above it. */
export function rowsOf(c: Ctx, row: RowSpec, cols: ColDef[]): { head?: TRow; rows: TRow[] }[] {
  if (row.by === 'day') return [{ rows: dayRows(c, cols) }];
  if (row.by === 'person') return personRows(c, cols, row.under);
  if (row.by === 'group') return [{ rows: groupRows(c, cols, row.key) }];
  return [{ rows: officeRows(c, cols) }];
}
