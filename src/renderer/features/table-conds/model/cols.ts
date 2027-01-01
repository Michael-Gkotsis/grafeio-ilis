// The columns of a table: one by its id, and the ones a kind of row can show.
//
// Purpose: `colOf`, `offered`.
// Does NOT: change a table (pages/tableview/model/edit.ts) or count (core/tableview).
// Owner layer: renderer/features/table-conds (pure).
// Why: the condition lines of «Αναλύσεις» and of a form of Έντυπα need the same list of columns.
// Covering test: test/tableview-edit.test.ts.
import {
  catalogueOf,
  colById,
  fitsCount,
  fitsRow,
  isOwnId,
  ownText,
  textsOf,
  thingCol,
  thingCols,
  type ColDef,
  type RowSpec,
  type TableDef,
} from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import { colShown } from '../../../shared/lib/colFn';
import { homed } from '../../../shared/lib/tableShown';

/** What says which columns a table has: its rows (a thing has its own list) and its own columns. */
export type Cols = Pick<TableDef, 'row' | 'own'>;

/** The column `id` of the table: from the catalogue, or one the user made (`def.own`). */
export function colOf(s: AppState, def: Cols, id: string): ColDef | undefined {
  if (!isOwnId(id)) return def.row.by === 'thing' ? thingCol(s, id) : colById(s, id);
  const own = def.own?.find((c) => c.id === id);
  // why the cast: an own column has no way to count of its own, only words and shape
  return own && (ownText(own, textsOf(s, def as TableDef)) as ColDef);
}

/** A row kind, or its plain name for the kinds with nothing more to say. */
type RowAt = RowSpec | Exclude<RowSpec['by'], 'thing'>;
const rowAt = (at: RowAt): RowSpec => (typeof at === 'string' ? ({ by: at } as RowSpec) : at);

/**
 * The columns that can be shown for a row kind. `allOffices` leaves out the columns of one office only, which the
 * table of «Όλη η Μονάδα» cannot show.
 */
export const offered = (
  s: AppState,
  at: RowAt,
  allOffices: boolean,
  groups = false,
  count?: TableDef['count'],
): ColDef[] => {
  const row = rowAt(at);
  const all: ColDef[] = row.by === 'thing' ? thingCols(s, row.of) : catalogueOf(s);
  return all
    .filter(
      (c) =>
        (fitsRow(c, row) || (groups && fitsRow(c, ANY_GROUP))) &&
        fitsCount(c, count) &&
        !(allOffices && c.local) &&
        colShown(s.settings, c),
    )
    .map((c) => homed(s.settings, c));
};

/** A row of groups, for the columns a comparison of periods takes too. */
export const ANY_GROUP: RowSpec = { by: 'group', key: 'room' };

/** The most groups of conditions, and the most conditions in one group (what `readDef` keeps). */
export const MAX_GROUPS = 8;
export const MAX_CONDS = 8;
