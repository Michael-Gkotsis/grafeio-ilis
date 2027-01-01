// Puts the rows of a package of changes into a copy of another office (L2.6).
//
// Purpose: `applyRowsToDb` (rows into an open database, one transaction) and `applyChangesFile` (a copy file: rows, check,
//   keep `ilh.prev.db`, rename); the worker runs the second one (job `applyChanges`).
// Does NOT: open `data/ilh.db`, decide whether the rows may be applied (core/org/changes.ts `takePlan`), or touch the org file.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: a copy changes ONLY through a package. The new file is written beside the copy (`.tmp`), checked like a full package,
//   then renamed over it; the copy it replaces stays as `ilh.prev.db` (same as a full package). A failed apply leaves the copy as it was.
// Covering test: test/levels-changes.test.ts.
import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database } from 'sql.js';
import {
  applyRows,
  comparePrints,
  type AreaId,
  type ChangeRow,
  type DataPrint,
  type RowTarget,
} from '../../../core/org';
import { copyDurable, writeDurable } from '../../files';
import { printOfDb } from './dataPrint';
import { quickCheck } from './errors';
import { KEY_COL } from './keyCol';
import { KV_ENTRIES } from './kv';

function targetOf(db: Database): RowTarget {
  const col = (tbl: string): [string, boolean] => {
    const c = KEY_COL[tbl];
    if (!c) throw new Error('Άγνωστος πίνακας στο πακέτο: ' + tbl);
    return c;
  };
  const key = (tbl: string, k: string): string | number => (col(tbl)[1] ? Number(k) : k);
  return {
    put: (tbl, k, json) =>
      db.run(`INSERT OR REPLACE INTO ${tbl} (${col(tbl)[0]}, data) VALUES (?, ?)`, [key(tbl, k), json]),
    del: (tbl, k) => db.run(`DELETE FROM ${tbl} WHERE ${col(tbl)[0]} = ?`, [key(tbl, k)]),
    getKv: (k) => {
      const r = db.exec('SELECT value FROM kv WHERE key = ?', [k]);
      return r.length ? String(r[0].values[0][0]) : null;
    },
    putKv: (k, json) =>
      json === null
        ? db.run('DELETE FROM kv WHERE key = ?', [k])
        : db.run('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [k, json]),
  };
}

/** The rows into `db` inside a transaction the caller already began (L3.3a: the live apply adds its journal rows to it). */
export const applyRowsIn = (db: Database, rows: readonly ChangeRow[]): number =>
  applyRows(targetOf(db), rows, (k) => KV_ENTRIES[k]);

/** The rows into `db`, in ONE transaction (a thrown error rolls everything back). */
export function applyRowsToDb(db: Database, rows: readonly ChangeRow[]): number {
  db.run('BEGIN');
  try {
    const n = applyRowsIn(db, rows);
    db.run('COMMIT');
    return n;
  } catch (e) {
    db.run('ROLLBACK');
    throw e;
  }
}

const TABLES = "('person','status','guard','kv','audit')";
function checkDb(db: Database): string | null {
  const bad = quickCheck(db);
  if (bad) return bad;
  const t = db.exec(`SELECT count(*) FROM sqlite_master WHERE type='table' AND name IN ${TABLES}`);
  return Number(t[0].values[0][0]) === 5 ? null : 'Δεν είναι βάση του Γραφείου Λοχία';
}

/** null = done with no check; a text = the reason it failed; `differ` = done, and how the copy compares ([] = the same). */
export type ApplyResult = string | null | { differ: AreaId[] };

/** The copy against the sender's fingerprint; a check that cannot be made is no verdict, never a failed apply. */
function checkCopy(db: Database, mark: DataPrint): ApplyResult {
  try {
    const differ = comparePrints(mark, printOfDb(db, mark.n, true));
    return differ ? { differ } : null;
  } catch (e) {
    console.error('org: έλεγχος αντιγράφου', e);
    return null;
  }
}

/**
 * Puts `rows` into the copy `live`, and compares it with `mark` when the package has one (the copy in memory is the file just
 * written, so nothing is read twice). On failure the copy is unchanged. `wasm` = the path of `sql-wasm.wasm`.
 */
export async function applyChangesFile(
  wasm: string,
  live: string,
  rows: ChangeRow[],
  mark?: DataPrint,
): Promise<ApplyResult> {
  if (!fs.existsSync(live)) return 'Δεν υπάρχει αντίγραφο.';
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const db = new SQL.Database(fs.readFileSync(live));
  const tmp = path.join(path.dirname(live), 'ilh.in.db');
  try {
    applyRowsToDb(db, rows);
    const bad = checkDb(db);
    if (bad) return bad;
    writeDurable(tmp, db.export());
    copyDurable(live, path.join(path.dirname(live), 'ilh.prev.db'));
    fs.renameSync(tmp, live);
    return mark ? checkCopy(db, mark) : null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  } finally {
    db.close();
    fs.rmSync(tmp, { force: true });
  }
}
