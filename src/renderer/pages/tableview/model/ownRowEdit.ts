// The changes of a table that concern its own rows.
//
// Purpose: `saveOwnRow`, `deleteOwnRow`, `moveOwnRow` and `newRowId`.
// Does NOT: make a formula (rowDraft.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: a table with no own rows has no `ownRows` field, so it is the same as before the first one.
// Covering test: test/tableview-own-row-screen.test.ts.
import { MAX_OWN_ROWS, ROW_PREFIX, type OwnRow, type TableDef } from '../../../../core/tableview';

/** A new id for an own row. */
export const newRowId = (): string => ROW_PREFIX + Math.random().toString(36).slice(2, 10).padEnd(8, '0');

/** `def` with these own rows; without the field when there are none. */
export function withRows(def: TableDef, rows: OwnRow[]): TableDef {
  const { ownRows: _old, ...rest } = def;
  return rows.length ? { ...rest, ownRows: rows } : rest;
}

/** Puts an own row in the table: a new one goes last, a changed one stays where it is. */
export function saveOwnRow(def: TableDef, row: OwnRow): TableDef {
  const old = def.ownRows ?? [];
  const has = old.some((r) => r.id === row.id);
  if (!has && old.length >= MAX_OWN_ROWS) return def;
  return withRows(def, has ? old.map((r) => (r.id === row.id ? row : r)) : [...old, row]);
}

export const deleteOwnRow = (def: TableDef, id: string): TableDef =>
  withRows(
    def,
    (def.ownRows ?? []).filter((r) => r.id !== id),
  );

/** One place up (-1) or down (+1) among the own rows. */
export function moveOwnRow(def: TableDef, id: string, by: -1 | 1): TableDef {
  const rows = [...(def.ownRows ?? [])];
  const at = rows.findIndex((r) => r.id === id);
  if (at < 0 || !rows[at + by]) return def;
  [rows[at], rows[at + by]] = [rows[at + by], rows[at]];
  return withRows(def, rows);
}
