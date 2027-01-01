// The change list «journal» (schema step 3, L2.5): one row per changed record, written in the same save.
//
// Purpose: `Changes` (what one `Store.commit` collects), `journalRows` (writes the rows inside the commit), `journalAudit`,
//   `journalCheck` (renews the base when the numbers cannot be trusted), `journalRenew`, `journalHead`, `journalSince`,
//   `journalPrune`, `JOURNAL_MAX`.
// Does NOT: read or write files (the Store's flush writes the file), make packages (L2.6), prune from receipts (L2.7) or
//   decide when the journal is on (`features/org/journalOn.ts`). With no `JournalCtx` the Store calls nothing here.
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why (the plan, Michael 15/12): each desk numbers its changes 1, 2, 3...; the receiver keeps the last number of each
//   desk; a missing number asks for a full package; the PC clock decides nothing; a full package always works. So a
//   series of numbers (the «base», `meta.jbase`) is trusted only while this app wrote every change of the file; when it
//   cannot be sure (first start, a restore, a save by an older app or with the journal off, the cap) it starts a new
//   base and the next package is full. An older app opening a step-3 file skips the migration loop and never reads
//   this table; its own saves write no journal rows, which the audit check (`jaudit`) finds at the next open.
// Meta keys: `jbase` (id of the series), `jbaseAt` (start stamp `YYYY-MM-DD_HHMMSS`, same shape as `restoredAt`), `jnext`
//   (next number; only grows, never reused after a prune), `jaudit` (largest audit id at the last write with the journal on),
//   `jswap` (the `dbSwap` mark of `meta.json` this file has seen: a restore writes a new mark, so the check needs no clock).
// Covering test: test/levels-journal.test.ts, test/levels-journal-perf.test.ts.
import { randomBytes } from 'crypto';
import type { Database } from 'sql.js';
import {
  AREA_OF_KV,
  AREA_OF_TABLE,
  type AreaId,
  type JournalTable,
  type KvAreaKey,
} from '../../../core/org/journalAreas';
import { KV_DESK, SETTINGS_DESK, settingsKeysChanged } from '../../../core/org/deskMap';
import type { Settings } from '../../../core/model/settings';
import { nowParts, today } from '../../../shared/dates';
import { KV_ENTRIES, type KV_KEYS, entriesOf } from './kv';
import { diffMap } from './patch';

// A new `KV_KEYS` item does not compile until `AREA_OF_KV` has its area (and the test finds a key with no item).
const _everyKeyHasArea: Record<(typeof KV_KEYS)[number], AreaId> = AREA_OF_KV;
void _everyKeyHasArea;

/** Most rows kept. Over it the base is renewed ('cap'): a company that sends only full packages must not grow for ever. */
export const JOURNAL_MAX = 20000;

/**
 * Who writes: the office id and the desk. `desks` = the office has more than one desk (L3.3a): `settings` then writes one row
 * for each changed key and `printed` none. `max` = row cap, only for tests. Null = off.
 */
export type JournalCtx = { office: string; desk: string; desks?: true; max?: number } | null;

/** Why a base was renewed. */
export type RenewWhy = 'first' | 'restore' | 'hole' | 'cap' | 'esso';

/** One row of the table. `data` = the record as JSON TEXT (not parsed), or null when the record was deleted. */
export interface JournalRow {
  n: number;
  office: string;
  desk: string;
  area: AreaId;
  tbl: string;
  key: string;
  data: string | null;
}

/** `first` = smallest kept number, or `next` when the table is empty. */
export interface JournalHead {
  base: string;
  next: number;
  first: number;
}

/**
 * What the app knows outside the file: `swap` = the `dbSwap` mark of `meta.json`, which every restore (a copy, an older
 * ΕΣΣΟ) writes with a NEW value when it puts another file in place of `ilh.db`; `now` only for tests.
 */
export interface JournalInfo {
  swap?: string;
  now?: string;
}

type Pending = { area: AreaId; tbl: string; key: string; data: string | null };

/**
 * The changes of ONE commit, collected while it writes. `table` and `kv` get the JSON text commit already made, so no
 * value is stringified twice (an entry of a `kv` key with entries is stringified here: commit never had that text).
 */
export class Changes {
  readonly rows: Pending[] = [];
  /** `desks` = the office has desks (L3.3a): see `JournalCtx`. */
  constructor(private readonly desks = false) {}

  /** A record of a table: `json` = its new text, null = deleted. */
  table(tbl: JournalTable, key: unknown, json: string | null): void {
    this.rows.push({ area: AREA_OF_TABLE[tbl], tbl, key: String(key), data: json });
  }

  /**
   * A `kv` key that changed. With `KV_ENTRIES`: one row per changed, added or removed entry, key `kvKey|entryKey`; else
   * ONE row with the whole value (`whole` = the JSON text `writeKv` made, null = the key was removed).
   */
  kv(k: (typeof KV_KEYS)[number], before: unknown, after: unknown, whole: string | null): void {
    const area = AREA_OF_KV[k as KvAreaKey];
    if (this.desks && (k === 'printed' || k === 'settings')) {
      if (k === 'settings') this.settings(before as Settings, after as Settings);
      return; // `printed` is per PC: no row
    }
    if (!KV_ENTRIES[k]) {
      this.rows.push({ area, tbl: 'kv', key: k, data: whole });
      return;
    }
    const b = entriesOf(k, before);
    const a = entriesOf(k, after);
    // a list of records keeps its order on the copy only when the kept ones stay in order and the new ones come last
    // (a receiver adds a new entry at the end); else ONE row with the whole list. With desks a list every desk may write
    // always goes record by record: a whole list would cover the records other desks changed (an undo can reorder it)
    const shared = this.desks && KV_DESK[k as KvAreaKey] === 'any';
    if (KV_ENTRIES[k] === 'ids' && !shared && !sameOrder([...b.keys()], [...a.keys()])) {
      this.rows.push({ area, tbl: 'kv', key: k, data: whole });
      return;
    }
    const d = diffMap(b, a);
    for (const e of [...d.changed, ...d.added])
      this.rows.push({ area, tbl: 'kv', key: `${k}|${e}`, data: JSON.stringify(a.get(e)) ?? null });
    for (const e of d.removed) this.rows.push({ area, tbl: 'kv', key: `${k}|${e}`, data: null });
  }

  /** L3.3a: one row `settings|<key>` for each changed settings key that travels (a `'local'` key writes none); null = removed. */
  private settings(before: Settings, after: Settings): void {
    const was = after as unknown as Record<string, unknown>;
    for (const key of settingsKeysChanged(before, after)) {
      if (SETTINGS_DESK[key] === 'local') continue;
      const v = was[key];
      this.rows.push({ area: 'settings', tbl: 'kv', key: `settings|${key}`, data: v === undefined ? null : JSON.stringify(v) });
    }
  }
}

/** True when `after` = the keys of `before` that stay, in the same order, then the new keys. */
function sameOrder(before: string[], after: string[]): boolean {
  const kept = new Set(after);
  const stay = before.filter((x) => kept.has(x));
  const old = new Set(before);
  const added = after.filter((x) => !old.has(x));
  const want = [...stay, ...added];
  return want.length === after.length && want.every((x, i) => x === after[i]);
}

/** One `meta` value, or null (L3.3b: the desk positions are kept there too). */
export const getMeta = (db: Database, key: string): string | null => {
  const r = db.exec('SELECT value FROM meta WHERE key = ?', [key]);
  return r.length ? String(r[0].values[0][0]) : null;
};
/** Writes one `meta` value. Call inside the transaction that writes the rows it belongs to. */
export const setMeta = (db: Database, key: string, value: string): void => {
  db.run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
};
const num = (db: Database, sql: string): number => {
  const v = db.exec(sql)[0]?.values[0][0];
  return v === null || v === undefined ? 0 : Number(v);
};
const stampNow = (): string => {
  const d = nowParts();
  return today() + '_' + [d.h, d.mi, d.s].map((n) => String(n).padStart(2, '0')).join('');
};
const nextOf = (db: Database): number => Number(getMeta(db, 'jnext')) || 1;

/** Writes `jaudit` = the largest audit id. The Store calls it in `flush` with the journal on (one cheap query). */
export function journalAudit(db: Database): void {
  setMeta(db, 'jaudit', String(num(db, 'SELECT max(id) FROM audit')));
}

/**
 * A new series of numbers: a new `jbase`, no rows. `jnext` keeps growing (never reused). The caller flushes.
 * @returns `why`, so the caller can log it.
 */
export function journalRenew(db: Database, why: RenewWhy, swap?: string, now: string = stampNow()): RenewWhy {
  db.run('DELETE FROM journal');
  const base = randomBytes(8).toString('hex');
  setMeta(db, 'jbase', base);
  // a desk that just opened a full database (`mfull` = its id, `deskInviteDb.ts`): the id belongs to this first series only,
  // so a copy restored later, which has another series, does not claim the full database
  const full = getMeta(db, 'mfull');
  if (full && !full.includes('@')) setMeta(db, 'mfull', `${full}@${base}`);
  // information only (rule 3 of the plan: the PC clock decides nothing)
  setMeta(db, 'jbaseAt', now);
  if (swap) setMeta(db, 'jswap', swap);
  setMeta(db, 'jnext', String(nextOf(db)));
  journalAudit(db);
  return why;
}

/**
 * Called by `Store.setJournal` when the journal turns on (at open, or when the office gets a parent or a child). Renews
 * the base when it cannot be trusted: no base yet ('first'); another file was put in place of `ilh.db` since this file's
 * base was made (`info.swap` is not the mark the file saw: a restore keeps the OLD base and LOWER numbers, which the
 * receivers would take for packages that came before) ('restore'); an audit row the journal did not see, so an older app
 * or a save with the journal off changed the file ('hole'). No clock is compared.
 * @returns the reason, or null when the base stays.
 */
export function journalCheck(db: Database, info: JournalInfo = {}): RenewWhy | null {
  if (getMeta(db, 'jbase') === null) return journalRenew(db, 'first', info.swap, info.now);
  if ((info.swap ?? '') !== (getMeta(db, 'jswap') ?? '')) return journalRenew(db, 'restore', info.swap, info.now);
  if (num(db, 'SELECT max(id) FROM audit') > (Number(getMeta(db, 'jaudit')) || 0))
    return journalRenew(db, 'hole', info.swap, info.now);
  return null;
}

/**
 * Writes the rows of one commit. Call INSIDE the commit's BEGIN/COMMIT, so a rolled back commit leaves no rows.
 * Over `JOURNAL_MAX` rows (`ctx.max`) the base is renewed at once ('cap').
 * @returns 'cap' when the base was renewed, else null.
 */
export function journalRows(db: Database, ctx: NonNullable<JournalCtx>, changes: Changes): RenewWhy | null {
  if (!changes.rows.length) return null;
  let n = nextOf(db);
  for (const r of changes.rows)
    db.run('INSERT INTO journal (n, office, desk, area, tbl, key, data) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      n++,
      ctx.office,
      ctx.desk,
      r.area,
      r.tbl,
      r.key,
      r.data,
    ]);
  setMeta(db, 'jnext', String(n));
  // the numbers are consecutive until a prune, so the width of the range is the row count (no count(*) scan)
  if (n - num(db, 'SELECT min(n) FROM journal') > (ctx.max ?? JOURNAL_MAX)) return journalRenew(db, 'cap');
  return null;
}

/** The base id, the next number and the first kept number. Throws nothing on a file with no base (base ''). */
export function journalHead(db: Database): JournalHead {
  const next = nextOf(db);
  const min = db.exec('SELECT min(n) FROM journal')[0]?.values[0][0];
  return { base: getMeta(db, 'jbase') ?? '', next, first: min === null || min === undefined ? next : Number(min) };
}

/** The rows with a number above `n`, in order (L2.6 builds a package from them). `data` stays JSON text. */
export function journalSince(db: Database, n: number): JournalRow[] {
  const res = db.exec('SELECT n, office, desk, area, tbl, key, data FROM journal WHERE n > ? ORDER BY n', [n]);
  if (!res.length) return [];
  return res[0].values.map((v) => ({
    n: Number(v[0]),
    office: String(v[1]),
    desk: String(v[2]),
    area: String(v[3]) as AreaId,
    tbl: String(v[4]),
    key: String(v[5]),
    data: v[6] === null ? null : String(v[6]),
  }));
}

/** Deletes the rows with a number up to `upTo` (L2.7 calls it after every receiver confirmed them). `jnext` stays. */
export function journalPrune(db: Database, upTo: number): void {
  db.run('DELETE FROM journal WHERE n <= ?', [upTo]);
}

/**
 * The base work of `Store.setJournal`. `was` = the context before, `ctx` = the new one. On: `journalCheck`. Off: the next
 * «on» must not trust the base (changes made meanwhile are not in it, with or without an audit row), so the base goes.
 * @returns why the base was renewed, or null (the caller flushes when it is not null).
 */
export function journalSet(db: Database, was: JournalCtx, ctx: JournalCtx, info: JournalInfo = {}): RenewWhy | null {
  if (ctx) return journalCheck(db, info);
  if (was) db.run("DELETE FROM meta WHERE key IN ('jbase', 'jaudit')");
  return null;
}

/**
 * What a sender needs to choose and make a package (L2.6): the head, and the rows above `ack.n` when `ack` is of this
 * base (else null: only a full package can be sent).
 */
export function journalRead(db: Database, ack?: { base: string; n: number }): { head: JournalHead; rows: JournalRow[] | null } {
  const head = journalHead(db);
  return { head, rows: ack && ack.base === head.base ? journalSince(db, ack.n) : null };
}
