// Polling of the shared folder for packages addressed to this office.
//
// Purpose: `startOrgPoll` reads the folder `org.json` names once at start and every 5 minutes.
// Does NOT: use `fs.watch` (not reliable on network shares), open a dialog or tell the screen (no screen yet).
// Owner layer: main (architecture), `features/org`.
// Why: the lower offices put their packages in one shared folder; the higher office takes them without a click.
//   Nothing happens (no file read) when `folder` is not set.
// Covering test: test/levels-pack.test.ts (`pollFolder`).
import { DATA } from '../../app/paths';
import { loadOrg, saveTaken } from './orgDisk';
import { syncJournal } from './journalOn';
import { applyJob, takeEnv } from './ipc';
import { refreshFacts } from './facts';
import { pollFolderAsync } from './service';

const EVERY = 5 * 60 * 1000;

/** One round: takes what is there. Never throws. */
export async function pollOnce(): Promise<void> {
  try {
    const org = loadOrg(DATA);
    if (!org.folder) return;
    const r = await pollFolderAsync(takeEnv(), org, org.folder, applyJob);
    if (r.org !== org) syncJournal(saveTaken(DATA, org, r.org));
    if (r.lines.some((l) => l.status === 'new')) void refreshFacts();
  } catch (e) {
    console.error('org: κοινός φάκελος', e);
  }
}

/** Starts the polling: one round now, then every 5 minutes. */
export function startOrgPoll(): void {
  void pollOnce();
  void refreshFacts();
  setInterval(() => void pollOnce(), EVERY).unref();
}
