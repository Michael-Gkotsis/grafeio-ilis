// Reads the whole app state from an open database.
//
// Purpose: `allRows` (a query as a list of objects) and `loadState` (the tables and the `kv` rows as an `AppState`).
// Does NOT: open or migrate the database, set the ambient state (`Store.load` does, after this) or write anything.
// Owner layer: main (architecture), `shared/db`.
// Why: moved out of store.ts byte for byte (L2.5), so the oversize store.ts does not grow with the journal hook.
// Covering test: test/db.test.ts.
import type { Database } from 'sql.js';
import { emptyState, noPending, type AppState } from '../../../shared/domain';
import { applyKv } from './kvState';

/** The rows of a query as objects keyed by column name. No rows: an empty list. */
export function allRows<T>(db: Database, sql: string): T[] {
  const res = db.exec(sql);
  if (!res.length) return [];
  const { columns, values } = res[0];
  return values.map((row) => Object.fromEntries(columns.map((c, i) => [c, row[i]])) as T);
}

/** The state kept in `db`: people, statuses, guards, caps, requests and every `kv` key. */
export function loadState(db: Database): AppState {
  const all = <T>(sql: string): T[] => allRows<T>(db, sql);
  const s = emptyState();
  s.people = all<{ data: string }>('SELECT data FROM person ORDER BY id').map((r) => JSON.parse(r.data));
  s.statuses = noPending({
    ...s,
    statuses: all<{ data: string }>('SELECT data FROM status').map((r) => JSON.parse(r.data)),
  }).statuses;
  for (const r of all<{ date: string; data: string }>('SELECT date, data FROM guard'))
    s.guards[r.date] = JSON.parse(r.data);
  for (const r of all<{ pid: number; data: string }>('SELECT pid, data FROM cap')) s.caps[r.pid] = JSON.parse(r.data);
  const kv = new Map(
    all<{ key: string; value: string }>('SELECT key, value FROM kv').map((r) => [r.key, JSON.parse(r.value)]),
  );
  applyKv(s, kv);
  s.requests = all<{ data: string }>('SELECT data FROM request').map((r) => JSON.parse(r.data));
  return s;
}
