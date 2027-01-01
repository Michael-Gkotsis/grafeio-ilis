// The current value of the record a desk row is about, read from the open database (improvement 1).
//
// Purpose: `valueReader` (the JSON text of a table record, a whole `kv` value or one entry of it; null = no record).
// Does NOT: write (applyChanges.ts does) or know desks.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: the rules compare what a row would change with what is there now. A `kv` value is parsed once for each reader, so
//   thousands of rows of one list cost one parse.
// Covering test: test/levels-desk-one-value.test.ts.
import type { Database } from 'sql.js';
import { KEY_COL } from './applyChanges';
import { KV_ENTRIES } from './kv';

/** A reader over the database as it is now: make a new one after a write. */
export function valueReader(db: Database): (r: { tbl: string; key: string }) => string | null {
  const first = (sql: string, key: string | number): string | null => {
    const v = db.exec(sql, [key])[0]?.values[0][0];
    return v === undefined || v === null ? null : String(v);
  };
  const whole = (key: string): string | null => first('SELECT value FROM kv WHERE key = ?', key);
  const parsed = new Map<string, Map<string, unknown>>();
  const entries = (base: string): Map<string, unknown> => {
    let m = parsed.get(base);
    if (!m) {
      const v: unknown = JSON.parse(whole(base) ?? 'null');
      m =
        KV_ENTRIES[base] === 'ids'
          ? new Map(((v as { id: string }[] | null) ?? []).map((x) => [String(x.id), x]))
          : new Map(Object.entries((v as Record<string, unknown> | null) ?? {}));
      parsed.set(base, m);
    }
    return m;
  };
  return (r) => {
    if (r.tbl !== 'kv') {
      const c = KEY_COL[r.tbl];
      return c ? first(`SELECT data FROM ${r.tbl} WHERE ${c[0]} = ?`, c[1] ? Number(r.key) : r.key) : null;
    }
    const at = r.key.indexOf('|');
    if (at < 0) return whole(r.key);
    const x = entries(r.key.slice(0, at)).get(r.key.slice(at + 1));
    return x === undefined ? null : JSON.stringify(x);
  };
}
