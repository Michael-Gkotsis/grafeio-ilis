// The lines of a table after `rows` and `hide`, sorted, with the group lines and the counts.
//
// Purpose: `shapeTable` = the lines as the answer gives them, the soldiers behind «Σύνολο» and each group, and `shown`.
// Does NOT: make the closing lines (run.ts) or judge `who` (filter.ts, before the lines are made).
// Owner layer: core/tableview (pure).
// Why: the table and the list behind a number must leave out the same rows.
// Covering tests: test/tableview-filter.test.ts, test/tableview-filter-who.test.ts.
import type { Person } from '../model/person';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { sortKeys, sortRows } from './ends';
import { passesRow } from './filter';
import { countedSplit } from './countPeople';
import { canSplit, splitBy } from './groups';
import { daysIn } from './period';
import { groupRow, rowsOf, type Block, type Line } from './rows';
import type { TableAnswer, TableDef, TRow } from './types';

/** A shaped table. */
export interface Shaped {
  rows: TRow[];
  /** The lines that stay, without group lines. */
  stay: TRow[];
  /** The same lines before `rows` and `hide`. */
  made: TRow[];
  /** The soldiers of «Σύνολο». */
  men: Person[];
  /** The soldiers of each group line (by its key). */
  lines: Map<string, Person[]>;
  shown: NonNullable<TableAnswer['shown']>;
  /** Only with `ownRows`: every line and group line before `rows` and `hide`. */
  whole: Line[];
}

/** The number of rows with no `who`, `rows` or `hide`. */
function rowsBefore(c: Ctx, def: TableDef): number {
  if (def.row.by === 'day') return daysIn(c.period.from, c.period.to).length;
  if (def.row.by === 'person') return c.strength.length;
  if (def.row.by === 'group') return canSplit(c.s, def.row.key) ? countedSplit(c, def.row.key, c.strength).length : 1;
  return 1;
}

/** The size of each group before `who` (only for person rows under group lines). */
function groupSizes(c: Ctx, def: TableDef): Map<string, number> {
  const under = def.row.by === 'person' ? def.row.under : undefined;
  if (!under || !canSplit(c.s, under)) return new Map();
  return new Map(splitBy(c.s, under, c.strength).map((g) => [g.id, g.members.length]));
}

/**
 * The lines of the table of `def`.
 * @param cols - the columns of the table
 * @param rowCols - the columns of the `rows` conditions (they need not be shown)
 */
export function shapeTable(c: Ctx, def: TableDef, cols: ColDef[], rowCols: ColDef[]): Shaped {
  const wide = [...cols, ...rowCols.filter((col) => !def.cols.includes(col.id))];
  const ids = wide.map((col) => col.id);
  const hidden = new Set(def.hide);
  const sizes = groupSizes(c, def);
  const keys = sortKeys(def);
  const cut = (r: TRow): TRow => (wide.length === cols.length ? r : { ...r, cells: r.cells.slice(0, cols.length) });
  const made: TRow[] = [];
  const whole: Line[] = [];
  let hiddenCount = 0;
  const blocks = rowsOf(c, def.row, wide, def.cmp).map((b: Block) => {
    const passed = b.lines.filter((l) => passesRow(l.row.cells, def.rows, ids));
    const kept = passed.filter((l) => !hidden.has(l.row.key));
    made.push(...b.lines.map((l) => l.row));
    if (def.ownRows) {
      whole.push(...b.lines.map((l) => ({ row: cut(l.row), men: l.men })));
      const all = b.lines.flatMap((l) => l.men);
      if (b.group) whole.push({ row: groupRow(c, cols, { ...b.group, members: all }), men: all });
    }
    hiddenCount += passed.length - kept.length;
    const stay = sortRows(
      kept.map((l) => cut(l.row)),
      keys,
    );
    const men = kept.flatMap((l) => l.men);
    if (!b.group || !kept.length)
      return { stay, rows: stay, men, lines: kept.map((l): [string, Person[]] => [l.row.key, l.men]) };
    const head = groupRow(c, cols, { ...b.group, members: men });
    const of = sizes.get(b.group.id);
    const first = of !== undefined && of !== men.length ? { ...head, of } : head;
    return { stay, rows: [first, ...stay], men, lines: [[head.key, men] satisfies [string, Person[]]] };
  });
  const stay = blocks.flatMap((b) => b.stay);
  const left = !!(def.rows?.length || def.hide?.length);
  return {
    rows: blocks.flatMap((b) => b.rows),
    stay,
    made,
    whole,
    men: left && def.row.by !== 'day' ? blocks.flatMap((b) => b.men) : c.base,
    lines: new Map(blocks.flatMap((b) => b.lines)),
    shown: { n: stay.length, of: rowsBefore(c, def), hidden: hiddenCount },
  };
}
