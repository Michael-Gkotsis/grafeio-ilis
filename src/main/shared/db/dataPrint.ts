// The fingerprint of the travelling data of a database file, for the worker.
//
// Purpose: `printOfDb` (an open database → `DataPrint`), `printFile` (the same from the flushed file, with the journal head it
//   stands on), `cachedPrint` (one computation for each key).
// Does NOT: say what is covered or compare (core/org/dataPrint.ts), write anything, or keep the state in memory: one record or
//   one `kv` value is parsed at a time.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: a `kv` value goes through the same `applyKv` as a load of the app, so a default that one PC has written and another has
//   not (or an older shape) is the same data. Records are read in the order of their key, lists with ids sorted by id: the order
//   of arrival differs between desks.
// Covering test: test/levels-data-print.test.ts, test/levels-data-print-perf.test.ts.
import { createHash, type Hash } from 'crypto';
import fs from 'fs';
import initSqlJs, { type Database } from 'sql.js';
import {
  AREAS,
  AREA_OF_KV,
  AREA_OF_TABLE,
  PRINT_RULE,
  canonical,
  coveredKeys,
  isAbsent,
  type AreaId,
  type DataPrint,
  type JournalTable,
  type KvAreaKey,
} from '../../../core/org';
import { emptyState, noPending } from '../../../shared/domain';
import { journalHead } from './journal';
import { KEY_COL } from './keyCol';
import { KV_ENTRIES } from './kv';
import { applyKv } from './kvState';

const short = (h: Hash): string => h.digest('hex').slice(0, 16);
const sha = (text: string): string => short(createHash('sha1').update(text));

/** The rows of a query one at a time. */
function each(db: Database, sql: string, fn: (v: unknown[]) => void, params: string[] = []): void {
  const st = db.prepare(sql, params);
  try {
    while (st.step()) fn(st.get());
  } finally {
    st.free();
  }
}

/** A `kv` value as the app loads it (a retired key is not loaded: as stored). */
function loaded(key: string, raw: string | undefined): unknown {
  const s = emptyState();
  const parsed: unknown = raw === undefined ? undefined : JSON.parse(raw);
  applyKv(s, new Map(parsed === undefined ? [] : [[key, parsed]]));
  return key in s ? (s as unknown as Record<string, unknown>)[key] : parsed;
}

const byId = (a: { id?: unknown }, b: { id?: unknown }): number => (String(a.id) < String(b.id) ? -1 : 1);

/** The fingerprint of `db` at journal position `n`; `up` = for the office above (`coveredKeys(true)`). */
export function printOfDb(db: Database, n: number, up = false): DataPrint {
  const keys = coveredKeys(up);
  const areas = new Map<AreaId, Hash>();
  const put = (area: AreaId, line: string): void => {
    let h = areas.get(area);
    if (!h) {
      h = createHash('sha1');
      areas.set(area, h);
    }
    h.update(line + '\n');
  };
  for (const t of keys.tables) {
    const [col] = KEY_COL[t];
    const area = AREA_OF_TABLE[t as JournalTable];
    each(db, `SELECT ${col}, data FROM ${t} ORDER BY ${col}`, ([id, data]) => {
      let rec: unknown = JSON.parse(String(data));
      if (t === 'status') rec = noPending({ statuses: [rec as never] }).statuses[0];
      if (t !== 'cap' || !isAbsent(rec)) put(area, `${t}|${String(id)}|${canonical(rec)}`);
    });
  }
  const raw = (key: string): string | undefined => {
    let v: string | undefined;
    each(db, 'SELECT value FROM kv WHERE key = ?', ([x]) => (v = String(x)), [key]);
    return v;
  };
  for (const key of keys.kv) {
    let v = loaded(key, raw(key));
    if (KV_ENTRIES[key] === 'ids' && Array.isArray(v)) v = [...(v as { id?: unknown }[])].sort(byId);
    if (!isAbsent(v)) put(AREA_OF_KV[key as KvAreaKey], `${key}|${canonical(v)}`);
  }
  const settings = loaded('settings', raw('settings')) as Record<string, unknown>;
  for (const k of keys.settings)
    if (!isAbsent(settings[k])) put(AREA_OF_KV.settings, `settings|${k}|${canonical(settings[k])}`);
  const a: DataPrint['a'] = {};
  for (const id of Object.keys(AREAS) as AreaId[]) {
    const h = areas.get(id);
    if (h) a[id] = short(h);
  }
  return { v: PRINT_RULE, n, h: sha(canonical(a)), keys: sha(canonical(keys)), a };
}

/** The mark of a file with the head of its journal; the mark stands at `next - 1`. */
export interface FilePrint {
  base: string;
  next: number;
  mark: DataPrint;
}

/** `printOfDb` of the file `file` (`wasm` = the path of `sql-wasm.wasm`). */
export async function printFile(wasm: string, file: string, up = false): Promise<FilePrint> {
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    const { base, next } = journalHead(db);
    return { base, next, mark: printOfDb(db, next - 1, up) };
  } finally {
    db.close();
  }
}

/** `make` once for each `key` (the journal head): the same key again gives the kept answer. */
export function cachedPrint(make: () => Promise<FilePrint>): (key: string) => Promise<FilePrint> {
  let kept: { key: string; print: FilePrint } | null = null;
  return async (key) => {
    if (kept?.key === key) return kept.print;
    const print = await make();
    kept = { key, print };
    return print;
  };
}
