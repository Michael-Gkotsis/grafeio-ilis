// The shapes of an own row: a formula on the rows of the table.
//
// Purpose: `OwnRow` (a row the user made) and its limits.
// Does NOT: read, compute or name anything.
// Owner layer: core/tableview/ownrow (pure).
// Why: an own row lives inside the table definition, like an own column, so it travels with a saved view. `f` is the
//   `Term` of an own column; its `col` ids are the keys of rows (`TRow.key`).
// Covering test: test/tableview-own-row.test.ts.
import type { Term } from '../own/types';

/** What the form of the screen made. */
export type OwnRowKind = 'sum' | 'mean' | 'diff' | 'pct' | 'max' | 'free';

/**
 * A row the user made. The shape of `f` follows `kind`: `sum` = rows joined with +; `mean` and `max` = a `mean` term
 * that lists the rows (`max` takes the largest of them); `diff` = first − second; `pct` = first ÷ second; `free` = any
 * formula without «% του συνόλου», «Μέσος όρος όλων», «Τρέχον άθροισμα» and «Θέση στη σειρά».
 */
export interface OwnRow {
  /** 'row:' and at least 6 small letters or digits. */
  id: string;
  name: string;
  kind: OwnRowKind;
  f: Term;
  /** The user's sentence for «Τι σημαίνει». */
  say?: string;
}

/** The id of every own row starts with this. */
export const ROW_PREFIX = 'row:';
export const MAX_OWN_ROWS = 12;

/** Is this the key of an own row? */
export const isRowId = (key: string): boolean => key.startsWith(ROW_PREFIX);

const onlyAdds = (f: Term): boolean =>
  f.t === 'col' || (f.t === 'op' && f.op === 'plus' && onlyAdds(f.a) && onlyAdds(f.b));

/** True when the row is its rows together: counts are added and ratios are made again. */
export const addsRows = (r: Pick<OwnRow, 'kind' | 'f'>): boolean =>
  (r.kind === 'sum' || r.kind === 'free') && onlyAdds(r.f);
