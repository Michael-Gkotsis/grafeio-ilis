// The database schema: its version, the migration steps and how many undo patches are kept.
//
// Purpose: `SCHEMA_VERSION`, `UNDO_KEEP` and `MIGRATIONS` (one SQL script per version).
// Does NOT: run the migrations (`Store.migrate` in store.ts does).
// Owner layer: main (architecture), `shared/db`.
// Why: FROZEN data contract (CLAUDE.md hard rule 3). Users upgrade in place from `data/ilh.db`, so the tables, the
//   version number and the order of the steps must never change. A new schema change is appended as a new step and
//   `SCHEMA_VERSION` goes up by one. Moved from src/main/db.ts with the text byte for byte.
// Covering test: test/db.test.ts.

/** The version of the schema this build writes. `MIGRATIONS[v]` upgrades a file from version `v` to `v + 1`. */
export const SCHEMA_VERSION = 3;

/**
 * The lowest schema version whose app can open a file of `SCHEMA_VERSION` (a full package says it in `PackMeta.schema`).
 * Step 3 only adds the table `journal`, which an older app never reads, so an app of step 2 still opens it: a company
 * with the new app keeps sending full packages that a unit with the old app takes (Michael 15/12, old card 8, option 0).
 * Raise it only with a step an older app cannot open.
 */
export const READ_SCHEMA = 2;

/** How many of the newest audit rows with a patch can be undone. Older rows lose their patch. */
export const UNDO_KEEP = 50;

/** The migration scripts, by the version they upgrade from (index 0 creates version 1). */
export const MIGRATIONS: string[] = [
  `CREATE TABLE person (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE status (id TEXT PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE guard (date TEXT PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE cap (pid INTEGER PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
   CREATE TABLE audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, day TEXT, text TEXT, files TEXT, source TEXT,
                       patch TEXT, undoable INTEGER, undone INTEGER DEFAULT 0);
   CREATE INDEX audit_day ON audit(day);`,
  // 2: soldiers' requests (ΗΚΑΙ, 5. ΑΙΤΗΣΕΙΣ); the old version of the app simply does not read this table
  `CREATE TABLE request (id TEXT PRIMARY KEY, data TEXT NOT NULL);`,
  // 3: the change list «journal» (L2.5): one row per changed record, written only when the office has an office above,
  // offices below or other desks (shared/db/journal.ts). `n` = the change number of the desk (never reused; the next
  // number is in `meta` key `jnext`); `data` NULL = the record was deleted. An older app opening a step-3 file skips this
  // loop (its version is not above the file's) and never reads the table; its own saves write no rows, which the check of
  // `meta.jaudit` finds at the next open (the base is then renewed and the next package is full).
  `CREATE TABLE journal (n INTEGER PRIMARY KEY, office TEXT NOT NULL, desk TEXT NOT NULL, area TEXT NOT NULL,
                         tbl TEXT NOT NULL, key TEXT NOT NULL, data TEXT);`,
];
