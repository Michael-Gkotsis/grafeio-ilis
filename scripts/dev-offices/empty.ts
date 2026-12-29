// Is an office empty: a «Λόχος / Ίλη» with no data yet, so sample data may go in.
//
// Purpose: `isEmptyData` (the database of one office) and `isEmptyOffice` (also the level).
// Does NOT: write anything; the database is only read through sql.js.
// Owner layer: scripts (dev tool only).
// Why: sample data must never go over real data. A database that cannot be read counts as not empty.
// Covering test: test/dev-offices-sample.test.ts.
import fs from 'fs';
import path from 'path';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { tierOf } from '../../src/core/org';
import { loadOrg } from '../../src/main/features/org/orgDisk';
import { PROFILE } from './offices';

export const dataDirOf = (office: string): string => path.join(office, PROFILE, 'data');

let sql: Promise<SqlJsStatic> | null = null;
/** The window asks every 2 seconds: one answer for one size and time of the file. */
const cache = new Map<string, { key: string; empty: boolean }>();

/** What the app itself writes in a new office: the settings, and the day of its daily job. */
const OWN_KEYS = new Set(['settings', 'lastExpire']);

/** The stored text of a list or an object with nothing in it. */
const isBare = (text: string): boolean => ['', '[]', '{}', 'null'].includes(text.trim());

function countEmpty(SQL: SqlJsStatic, file: string): boolean {
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    const people = Number(db.exec('SELECT count(*) FROM person')[0]?.values[0]?.[0] ?? 0);
    const kv = db.exec('SELECT key, value FROM kv')[0]?.values ?? [];
    return people === 0 && kv.every(([key, value]) => OWN_KEYS.has(String(key)) || isBare(String(value)));
  } finally {
    db.close();
  }
}

/** No soldiers and nothing else written by the user but settings (a note, a cadre member, a weapon). A missing database is empty; an unreadable one is not. */
export async function isEmptyData(dataDir: string, wasm: string): Promise<boolean> {
  const file = path.join(dataDir, 'ilh.db');
  let key: string;
  try {
    const st = fs.statSync(file);
    key = `${st.size}:${st.mtimeMs}`;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT';
  }
  const known = cache.get(file);
  if (known?.key === key) return known.empty;
  let empty = false;
  try {
    sql ??= initSqlJs({ locateFile: () => wasm });
    empty = countEmpty(await sql, file);
  } catch {
    empty = false;
  }
  cache.set(file, { key, empty });
  return empty;
}

/** A «Λόχος / Ίλη» (tier 30) with no data. */
export async function isEmptyOffice(dir: string, wasm: string): Promise<boolean> {
  const dataDir = dataDirOf(dir);
  return tierOf(loadOrg(dataDir).self) === 30 && (await isEmptyData(dataDir, wasm));
}
