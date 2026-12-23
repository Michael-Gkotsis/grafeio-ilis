// The rows of each kind of table.
//
// Purpose: `rowsOf` = day, person, group or office lines with their cells and soldiers (not filtered, sorted or closed).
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
import { shortName, type Comparison } from './compare';
import type { Ctx } from './ctx';
import { countedSplit } from './countPeople';
import { canSplit, knownGroup, splitBy, type Group } from './groups';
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

/** A line of a table with the soldiers it counts (a day line has none). */
export interface Line {
  row: TRow;
  men: Person[];
}
/** Lines that may stand under one group line (person rows). */
export interface Block {
  group?: Group;
  lines: Line[];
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
    short: shortName(p),
    room: roomWord(c.s.settings, p.room, ''),
    pid: p.id,
    kind: 'row',
    cells: cols.map((col) => personCell(c, col, p)),
  };
}

/** The line of a group (also the group line above person rows). */
export const groupRow = (c: Ctx, cols: ColDef[], g: Group): TRow => ({
  key: 'g:' + g.id,
  label: g.label,
  kind: 'group',
  n: g.members.length,
  cells: cols.map((col) => membersCell(c, col, g.members, 'group')),
});

const personLines = (c: Ctx, cols: ColDef[], l: Person[]): Line[] =>
  l.map((p) => ({ row: personRow(c, cols, p), men: [p] }));

/** A person table: the soldiers by name, under a line for each group when `under` can split. */
function personRows(c: Ctx, cols: ColDef[], under: GroupKey | undefined): Block[] {
  const sorted = [...c.base].sort(byName);
  if (!under || !canSplit(c.s, under)) return [{ lines: personLines(c, cols, sorted) }];
  return splitBy(c.s, under, sorted).map((g) => ({ group: g, lines: personLines(c, cols, g.members) }));
}

/** A group table: one row for each group (one row for everybody when the unit cannot split). */
function groupRows(c: Ctx, cols: ColDef[], key: GroupKey): Line[] {
  const groups = canSplit(c.s, key) ? countedSplit(c, key, c.base) : [{ id: '', label: 'Όλοι', members: c.base }];
  return groups.map((g) => ({ row: { ...groupRow(c, cols, g), kind: 'row' as const }, men: g.members }));
}

const officeRows = (c: Ctx, cols: ColDef[]): Line[] => [
  {
    row: {
      key: 'office',
      label: unitWordsOf(c.s.settings).all,
      kind: 'row',
      n: c.base.length,
      cells: cols.map((col) => membersCell(c, col, c.base, 'office')),
    },
    men: c.base,
  },
];

/** A compared thing that is not there: its name (or id) and no numbers. */
const goneLine = (key: string, label: string, cols: ColDef[]): Line => ({
  row: { key, label, kind: 'row', cells: cols.map(() => null) },
  men: [],
});

/** One line for each compared group, in the asked order; a group with nobody counts 0. */
function comparedGroups(c: Ctx, cols: ColDef[], key: GroupKey, ids: string[]): Line[] {
  const found = new Map((canSplit(c.s, key) ? countedSplit(c, key, c.base) : []).map((g) => [g.id, g]));
  return ids.map((id) => {
    // why `found` first: a rank that only cadre hold is not known from the soldiers
    const label = knownGroup(c.s, key, id) ?? found.get(id)?.label ?? null;
    if (label === null) return goneLine('g:' + id, id, cols);
    const g = found.get(id) ?? { id, label, members: [] };
    return { row: { ...groupRow(c, cols, g), kind: 'row' }, men: g.members };
  });
}

/** One line for each compared soldier by short name; namesakes get the father's name. */
function comparedPeople(c: Ctx, cols: ColDef[], ids: number[]): Line[] {
  const here = new Map(c.base.map((p) => [p.id, p]));
  const lines = ids.map((id) => {
    const p = here.get(id);
    if (p) return { row: personRow(c, cols, p), men: [p] };
    const gone = c.byId.get(id);
    return goneLine('p' + id, gone ? gone.last + ' ' + gone.first : String(id), cols);
  });
  const shorts = lines.map((l) => l.row.short);
  return lines.map((l) => {
    const short = l.row.short;
    if (!short) return l;
    const twin = shorts.filter((x) => x === short).length > 1;
    const father = twin ? c.byId.get(l.row.pid!)?.father : '';
    return { ...l, row: { ...l.row, label: father ? short + ' του ' + father : short } };
  });
}

/** The blocks of lines of a table. */
export function rowsOf(c: Ctx, row: RowSpec, cols: ColDef[], cmp?: Comparison): Block[] {
  if (cmp?.by === 'group' && row.by === 'group') return [{ lines: comparedGroups(c, cols, row.key, cmp.ids) }];
  if (cmp?.by === 'person') return [{ lines: comparedPeople(c, cols, cmp.ids) }];
  if (row.by === 'day') return [{ lines: dayRows(c, cols).map((r) => ({ row: r, men: [] })) }];
  if (row.by === 'person') return personRows(c, cols, row.under);
  if (row.by === 'group') return [{ lines: groupRows(c, cols, row.key) }];
  return [{ lines: officeRows(c, cols) }];
}
