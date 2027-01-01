// Polling of the shared folder for packages addressed to this office.
//
// Purpose: `startOrgPoll` reads the folder `org.json` names once at start and every 5 minutes.
// L3.3b: with desks every desk also runs one round of the desk exchange (deskSync.ts) in the same timer.
// L2.7: after it takes packages it writes the answers down in the same folder, and it reads the answers from above.
// Does NOT: use `fs.watch` (not reliable on network shares) or open a dialog. A round that changed the org file (a package,
//   the numbers of an office with no app, an answer) tells the window (`onRemote`), so the screens read it again.
// Owner layer: main (architecture), `features/org`.
// Why: the lower offices put their packages in one shared folder; the higher office takes them without a click.
//   Nothing happens (no file read) when `folder` is not set.
// Covering test: test/levels-pack.test.ts (`pollFolder`).
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { hasDesks, mainOnly } from '../../../core/org';
import { loadOrg, saveTaken } from './orgDisk';
import { syncJournal } from './journalOn';
import { app } from 'electron';
import { applyJob, takeEnv } from './envs';
import { answerEnv, stamp } from './ipc';
import { refreshFacts } from './facts';
import { belowChanged, onPoolsLoaded, reloadPools } from './poolCache';
import { pollFolderAsync } from './service';
import { deskRound, writePoolsToFolder } from './deskSync';
import { viewsDown } from './sharedViews';
import { push } from './deskApply';
import { extFor } from './extSeatsMain';

const EVERY = 5 * 60 * 1000;

/** One round: takes what is there. Never throws. */
export async function pollOnce(): Promise<void> {
  try {
    const org = loadOrg(DATA);
    if (org.folder && hasDesks(org)) await deskRound(org.folder); // L3.3b: every desk, never throws
    if (!org.folder || mainOnly(org, '')) return; // L3.1a: only the main desk reads the shared folder
    const r = await pollFolderAsync(takeEnv(), org, org.folder, applyJob, answerEnv(), {
      at: stamp,
      appVersion: app.getVersion(),
      orders: () => store.state.ordersOut ?? [], // L3.5a
      views: viewsDown, // L3.9
      ext: extFor, // L4.4
    });
    if (r.org !== org) syncJournal(saveTaken(DATA, org, r.org));
    if (JSON.stringify(r.org) !== JSON.stringify(org)) push(); // not on a round that found nothing
    if (r.lines.some((l) => l.status === 'new')) void refreshFacts();
    if (r.lines.some((l) => l.status === 'new') || belowChanged(org, r.org)) void reloadPools(); // L5.6: also a new tree
  } catch (e) {
    console.error('org: κοινός φάκελος', e);
  }
}

/** Starts the polling: one round now, then every 5 minutes. */
export function startOrgPoll(): void {
  onPoolsLoaded(writePoolsToFolder); // L4.8: the desks get the pools when they are there
  void pollOnce();
  void refreshFacts();
  void reloadPools(); // L4.2: after the first paint the pools are there for the duty commands
  setInterval(() => void pollOnce(), EVERY).unref();
}
