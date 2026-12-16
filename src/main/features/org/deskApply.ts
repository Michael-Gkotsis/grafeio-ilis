// Rows of another desk into the live database, and the event that tells the window (L3.3a).
//
// Purpose: `applyFromDesk` (`applyRemote` on the open Store with the org file of this PC) and `replayOwnRows`; both send the
//   `onRemote` event ONCE after a good apply, so the renderer calls `sync` and shows the new data with no restart.
// Does NOT: read packages or folders (deskRound.ts, L3.3b), decide when to call or open a dialog.
// Owner layer: main (architecture), `features/org`.
// Why: the commands run in the renderer and main answers them; a change main makes on its own needs a push.
// Covering test: test/levels-desk-apply.test.ts.
import type { ChangeRow } from '../../../core/org';
import { deskOrg } from '../../app/deskGuard';
import { store, win } from '../../app/state';
import { eventChannel } from '../../ipc/handle';
import { applyRemote, replayOwn, type DeskChangeRow, type Origin, type RemoteOpts, type RemoteResult } from '../../shared/db/remoteApply';

const NONE: RemoteResult = { applied: 0, skipped: 0 };

/** Tells the window; never throws (a closed window is skipped). */
export const push = (): void => {
  try {
    win?.webContents.send(eventChannel('onRemote'));
  } catch {
    /* window closed */
  }
};

/** The rows of the desk `origin` into the live database; nothing happens when this office has no desks. */
export const applyFromDesk = (rows: readonly DeskChangeRow[], origin: Origin, opts?: RemoteOpts): RemoteResult => {
  const org = deskOrg();
  return org ? applyRemote(store, rows, origin, org, push, opts) : NONE;
};

/** The own rows (`ownRowsSince`) on top of a new full database; nothing happens when this office has no desks. */
export const replayOwnRows = (rows: readonly ChangeRow[]): RemoteResult => {
  const org = deskOrg();
  return org ? replayOwn(store, rows, org, push) : NONE;
};
