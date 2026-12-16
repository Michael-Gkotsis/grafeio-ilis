// The desk area of a change row, and the fold of settings sub-rows for the office above (L3.3a, pure).
//
// Purpose: `rowDeskArea` (the desk area of a row of a package or of the journal: table, `kv` key, `settings|<key>`),
//   `rowJournalArea` (its label for the journal), `foldSettings` (the rows `settings|<key>` of a range become ONE row `settings`
//   with the whole settings value), `ownRowsSince` (the rows of this desk the main desk has not confirmed).
// Does NOT: read or write the database, check who sent a row (main/shared/db/remoteApply.ts does) or change `deskMap.ts`.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: with desks the journal writes one row for each settings key, so two desks that change different keys never overwrite
//   each other; an office of today knows only the whole row `settings`, so a package for the office above carries the fold.
// Covering test: test/levels-desk-apply.test.ts.
import { KV_DESK, SETTINGS_DESK, TABLE_DESK, isFree, type DeskAreaOrAny } from './deskMap';
import type { AreaId, JournalTable, KvAreaKey } from './journalAreas';
import { AREA_OF_KV, AREA_OF_TABLE } from './journalAreas';
import type { ChangeRow } from './changes';

/** The prefix of a settings sub-row key. */
export const SETTINGS_ROW = 'settings|';

/** The part of a row key before the first `|`, and the rest ('' when there is none). */
const splitKey = (key: string): [string, string] => {
  const at = key.indexOf('|');
  return at < 0 ? [key, ''] : [key.slice(0, at), key.slice(at + 1)];
};

/**
 * The desk area of a row. A table row = the area of its table; `settings|<key>` = the area of that settings key (an unknown key
 * is `'forms'`, never free); another `kv` row = the area of its key. `undefined` = a row this desk cannot judge: an unknown
 * table or key, and the whole row `settings` (a desk with desks never writes it; it would overwrite every key).
 */
export function rowDeskArea(tbl: string, key: string): DeskAreaOrAny | undefined {
  if (tbl !== 'kv') return tbl in TABLE_DESK ? TABLE_DESK[tbl as JournalTable] : undefined;
  const [base, entry] = splitKey(key);
  if (!(base in KV_DESK)) return undefined;
  const area = KV_DESK[base as KvAreaKey];
  if (area !== 'keys') return area;
  if (!entry) return undefined;
  return entry in SETTINGS_DESK ? SETTINGS_DESK[entry as keyof typeof SETTINGS_DESK] : 'forms';
}

/** The journal label of a row (`undefined` for an unknown table or key). */
export function rowJournalArea(tbl: string, key: string): AreaId | undefined {
  if (tbl !== 'kv') return AREA_OF_TABLE[tbl as JournalTable];
  return AREA_OF_KV[splitKey(key)[0] as KvAreaKey];
}

/** True when a row never travels between desks (`'local'`). */
export const isLocalRow = (tbl: string, key: string): boolean => rowDeskArea(tbl, key) === 'local';

/** True when the row is free for every desk to write (`'any'` or `'local'`). */
export const isFreeRow = (tbl: string, key: string): boolean => {
  const a = rowDeskArea(tbl, key);
  return a !== undefined && isFree(a);
};

/**
 * The rows for the office above: every `settings|<key>` row is taken out and ONE row `settings` with `whole` (the JSON text of
 * the current settings) takes the place and the number of the LAST such row (a receiver applies rows above its number). A
 * whole row `settings` already in the range goes too. No `settings|<key>` row = the same array, `whole` is never asked (an
 * office with no desks sends its whole `settings` rows as before). Per-key rows with no text = an error, never a deletion.
 */
export function foldSettings(rows: readonly ChangeRow[], whole: () => string | null): ChangeRow[] {
  const is = (r: ChangeRow): boolean => r.tbl === 'kv' && (r.key === 'settings' || r.key.startsWith(SETTINGS_ROW));
  // only per-key rows need a fold: a range with whole `settings` rows alone (an office with no desks) is sent as it is
  if (!rows.some((r) => r.tbl === 'kv' && r.key.startsWith(SETTINGS_ROW))) return rows as ChangeRow[];
  const last = rows.reduce((at, r, i) => (is(r) ? i : at), -1);
  const text = whole();
  if (text === null) throw new Error('foldSettings: per-key settings rows need the whole settings text');
  return rows.flatMap((r, i) => (i === last ? [{ n: r.n, tbl: 'kv', key: 'settings', data: text }] : is(r) ? [] : [r]));
}

/** The rows of `desk` with a number above `acked` (the last number the main desk confirmed), in order. */
export const ownRowsSince = <R extends { n: number; desk: string }>(
  rows: readonly R[],
  acked: number,
  desk: string,
): R[] => rows.filter((r) => r.desk === desk && r.n > acked).sort((a, b) => a.n - b.n);
