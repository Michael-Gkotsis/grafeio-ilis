// Polling of the shared folder for packages addressed to this office.
//
// Purpose: `startOrgPoll` reads the folder `org.json` names once at start and every 5 minutes.
// Does NOT: use `fs.watch` (not reliable on network shares), open a dialog or tell the screen (no screen yet).
// Owner layer: main (architecture), `features/org`.
// Why: the lower offices put their packages in one shared folder; the higher office takes them without a click.
//   Nothing happens (no file read) when `folder` is not set.
// Covering test: test/levels-pack.test.ts (`pollFolder`).
import { DATA } from '../../app/paths';
import { loadOrg, saveOrg } from './orgDisk';
import { syncJournal } from './journalOn';
import { takeEnv } from './ipc';
import { refreshFacts } from './facts';
import { pollFolder } from './service';

const EVERY = 5 * 60 * 1000;

/** One round: takes what is there. Never throws. */
export function pollOnce(): void {
  try {
    const org = loadOrg(DATA);
    if (!org.folder) return;
    const r = pollFolder(takeEnv(), org, org.folder);
    if (r.lines.some((l) => l.status === 'new')) {
      saveOrg(DATA, r.org);
      syncJournal(r.org);
      void refreshFacts();
    }
  } catch (e) {
    console.error('org: κοινός φάκελος', e);
  }
}

/** Starts the polling: one round now, then every 5 minutes. */
export function startOrgPoll(): void {
  pollOnce();
  void refreshFacts();
  setInterval(pollOnce, EVERY).unref();
}
