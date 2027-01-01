// The closing lines of a table of soldiers, groups or offices.
//
// Purpose: `closingLines` = «Σύνολο» (counted on the people) and mean, max, min of the lines.
// Does NOT: lay out the rows (shape.ts) or fold days into steps (steps.ts).
// Owner layer: core/tableview (pure).
// Why: a step of a split column closes its lines exactly as the whole table does.
// Covering test: test/tableview-run.test.ts.
import type { Person } from '../model/person';
import { membersCell } from './cells';
import type { ColDef } from './colDef';
import type { Ctx } from './ctx';
import { defaultEnds, foldColumn, totalOf, type Folded } from './ends';
import { narrows } from './filter';
import type { TableDef, TEnd } from './types';

/** The label of a closing line: a table of soldiers that leaves some out names how many «Σύνολο» counts. */
const endLabel = (def: TableDef, folded: Folded, key: TEnd['key'], n: number): string =>
  key === 'total' && def.row.by === 'person' && narrows(def) ? totalOf(n) : folded.label(key);

/** True when «Σύνολο» counts the column. */
const inTotal = (def: TableDef, col: ColDef): boolean =>
  col.rows.includes(def.row.by) || (!!def.everybody && col.rows.includes('group'));

/** The closing lines of `def` for the lines of `folded` and the soldiers `men`. */
export const closingLines = (c: Ctx, def: TableDef, cols: ColDef[], folded: Folded, men: Person[]): TEnd[] =>
  defaultEnds(def).flatMap((key): TEnd[] => {
    if (key === 'total' && def.row.by === 'day') return [];
    const cells =
      key === 'total'
        ? cols.map((col) => (inTotal(def, col) ? membersCell(c, col, men, 'total') : null))
        : cols.map((col, i) =>
            // a mean of an own number is made again from the people, never as a mean of means
            key === 'mean' && col.pair
              ? membersCell(c, col, men, 'total')
              : foldColumn(
                  folded.rows.map((r) => r.cells[i]),
                  key,
                ),
          );
    return [{ key, label: endLabel(def, folded, key, men.length), cells }];
  });
