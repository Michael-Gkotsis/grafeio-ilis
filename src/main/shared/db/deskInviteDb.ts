// The database inside a desk invitation: the position the new desk starts from (L3.3b).
//
// Purpose: `stampDeskDb` (opens the bytes, takes the desk positions of the main desk out, writes `mgot` = the head of the main
//   journal, returns the new bytes).
// Does NOT: write a file, flush the Store or know the org file.
// Owner layer: main (architecture), `shared/db`. No Electron. The path of `sql-wasm.wasm` is an argument, so a test passes its own.
// Why: the desk that opens the invitation must know up to which main row its database is complete, so its first round asks
//   only for the rows after that. The position goes INTO the database (never org.json), so it travels with a restore too.
//   The positions of the main desk (`dgot:`, `dack:`, `dat:`, `dfull:`) mean nothing on another desk and are dropped.
// Covering test: test/levels-desk-sync.test.ts.
import initSqlJs from 'sql.js';
import { DESK_KEYS, setPos } from './deskPos';
import { journalHead, setMeta } from './journal';

/**
 * The bytes of `db` with `mgot` set to the last row of the journal head (nothing is set when the journal has no base) and,
 * for a full database, `mfull` = `id`: the desk that opens it says so, which the main desk checks.
 */
export async function stampDeskDb(wasm: string, db: Uint8Array, id?: string): Promise<Buffer> {
  const SQL = await initSqlJs({ locateFile: () => wasm });
  const d = new SQL.Database(db);
  try {
    d.run(
      "DELETE FROM meta WHERE key LIKE 'dgot:%' OR key LIKE 'dack:%' OR key LIKE 'dat:%' OR key LIKE 'dfull:%' OR key LIKE 'dlost:%' OR key LIKE 'dfid:%' OR key LIKE 'dpr:%' OR key IN ('mgot', 'macked', 'mat', 'msaw', 'mfull', 'dfix')",
    );
    const head = journalHead(d);
    if (head.base) setPos(d, DESK_KEYS.mgot, { base: head.base, n: head.next - 1 });
    if (id) setMeta(d, DESK_KEYS.mfull, id);
    return Buffer.from(d.export());
  } finally {
    d.close();
  }
}
