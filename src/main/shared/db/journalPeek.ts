// Reads the head and the change rows of a database file (L2.6), for the worker.
//
// Purpose: `peekJournal` (opens the flushed file read only in memory, answers `journalRead`).
// Does NOT: write anything, or open the Store (the Store file is oversize and keeps its `db` private).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: `send` flushes `data/ilh.db` first; the file is the same bytes a full package carries, so the sender reads the
//   journal from it in the worker and the window thread does not wait for it.
// Covering test: test/levels-changes.test.ts.
import fs from 'fs';
import initSqlJs from 'sql.js';
import type { DataPrint } from '../../../core/org';
import { printOfDb } from './dataPrint';
import { journalRead } from './journal';

/** `journalRead` of the file `file` (the path of `sql-wasm.wasm` is `wasm`). A file with no journal table: no base, no rows. */
export async function peekJournal(
  wasm: string,
  file: string,
  ack?: { base: string; n: number },
  withMark?: boolean,
): Promise<ReturnType<typeof journalRead> & { mark?: DataPrint }> {
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const db = new SQL.Database(fs.readFileSync(file));
  try {
    const read = journalRead(db, ack);
    return withMark ? { ...read, mark: printOfDb(db, read.head.next - 1, true) } : read;
  } finally {
    db.close();
  }
}
