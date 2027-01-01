// The worker jobs of an exchange of packages: what a take needs, and the journal read of a send.
//
// Purpose: `applyJob`, `takeEnv`, `peekSend` (the journal read with the fingerprint, and whether the file is still that one).
// Does NOT: take or write a package (packs.ts, sendPack.ts).
// Owner layer: main (architecture), `features/org`.
// Why: the window thread never opens a copy. A fingerprint speaks about the bytes it was made from, so a file written
//   meanwhile (the worker reads it while the app runs) sends no mark.
// Covering test: test/levels-data-up.test.ts.
import fs from 'fs';
import path from 'path';
import type { DataPrint, Seq } from '../../../core/org';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { applyChangesFile, type ApplyResult } from '../../shared/db/applyChanges';
import { printFile } from '../../shared/db/dataPrint';
import { peekJournal } from '../../shared/db/journalPeek';
import { SCHEMA_VERSION } from '../../shared/db/schema';
import { off } from '../../shared/worker';
import { doneOf } from './orderIpc';
import type { ApplyJob, TakeEnv } from './packs';

export const WASM = (): string => path.join(__dirname, 'sql-wasm.wasm');

/** Puts the rows of a package of changes into a copy, in the worker. */
export const applyJob = (job: ApplyJob): Promise<ApplyResult> =>
  off('applyChanges', [WASM(), job.live, job.rows, job.print], () =>
    applyChangesFile(WASM(), job.live, job.rows, job.print),
  );

/** What `takePack` needs: this data folder, the newest schema this app reads, and the check of `Store`. */
export const takeEnv = (): TakeEnv => ({
  dataDir: DATA,
  schema: SCHEMA_VERSION,
  validate: (f) => store.validate(f),
  doneOf, // L3.5a
  print: (file) => off('dataPrint', [WASM(), file, true], () => printFile(WASM(), file, true)),
});

const state = (file: string): string => {
  const s = fs.statSync(file);
  return s.mtimeMs + ':' + s.size;
};

/** The journal read of the flushed `file` with its mark; `print()` = the mark only while the file is the same. */
export async function peekSend(file: string, acked: Seq | undefined) {
  const before = state(file);
  const peek = await off('journalPeek', [WASM(), file, acked, true], () => peekJournal(WASM(), file, acked, true));
  return { peek, print: (): DataPrint | undefined => (state(file) === before ? peek.mark : undefined) };
}
