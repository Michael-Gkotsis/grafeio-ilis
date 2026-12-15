// «The next package» for the screens (L2.8): what `orgSend` would write now.
//
// Purpose: `nextPack` = `nextOf` (core/org/next.ts) on the same plan `sendPackage` follows (`planOf`), with the size of the rows as gzip KB.
// Does NOT: write a package, flush the database or read the journal (the caller gives `peek`, made by the worker job `journalPeek`).
// Owner layer: main (architecture), `features/org`.
// Why: the screen may only say what the send will do. `kb` is the gzip size of the same rows the package carries, rounded up.
// Covering test: test/levels-next.test.ts.
import { gzipSync } from 'zlib';
import { nextOf, type NextPack, type OrgFile } from '../../../core/org';
import { planOf, rowBytes, type Peek } from './sendPack';

/** The next package of `org` (null = no office above). `fullBytes` = size of the database file. */
export function nextPack(org: OrgFile, peek: Peek, fullBytes: number): NextPack | null {
  const rows = peek.rows ?? [];
  const plan = planOf(org, peek, fullBytes);
  const wire = plan.kind === 'changes' ? rows.map((r) => [r.n, r.tbl, r.key, r.data]) : [];
  const kb = Math.max(1, Math.ceil(gzipSync(JSON.stringify(wire)).length / 1024));
  return nextOf(org, {
    head: peek.head,
    full: org.full,
    acked: org.acked,
    changeBytes: peek.rows ? rowBytes(peek.rows) : 0,
    fullBytes,
    rows: rows.length,
    kb,
  });
}
