// The package a sample office with an office above sends when it is made, as «Στείλε» does.
//
// Purpose: `sendUp`: one package into the shared folder and the marks in `org.json`.
// Does NOT: import features/org/ipc.ts (it needs Electron).
// Owner layer: scripts (dev tool only).
// Why: the office above then takes it when it opens.
// Covering test: test/dev-offices-sample.test.ts.
import fs from 'fs';
import path from 'path';
import { peekJournal } from '../../src/main/shared/db/journalPeek';
import { READ_SCHEMA } from '../../src/main/shared/db/schema';
import type { Store } from '../../src/main/shared/db';
import { buildRelay } from '../../src/main/features/org/relayUp';
import { saveOrg } from '../../src/main/features/org/orgDisk';
import { sendPackage } from '../../src/main/features/org/sendPack';
import { stamp } from '../../src/main/features/org/stamp';
import type { OrgFile } from '../../src/core/org';

/** Returns the Greek reason when it cannot send; null when it sent, or when there is no office above. */
export async function sendUp(
  dataDir: string,
  org: OrgFile,
  store: Store,
  wasm: string,
  appVersion: string,
): Promise<string | null> {
  if (!org.parent || !org.folder) return null;
  fs.mkdirSync(org.folder, { recursive: true });
  const env = { schema: READ_SCHEMA, appVersion };
  const at = stamp();
  const file = path.join(dataDir, 'ilh.db');
  const peek = await peekJournal(wasm, file, org.acked);
  const r = sendPackage(
    org.folder,
    org,
    at,
    env,
    peek,
    fs.statSync(file).size,
    () => fs.readFileSync(file),
    () => JSON.stringify(store.state.settings),
    buildRelay(dataDir, org, at, env.schema, env.appVersion),
  );
  if (!r.ok) return r.error;
  saveOrg(dataDir, r.org);
  return null;
}
