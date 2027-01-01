// Puts another database file in place of `data/ilh.db` (the swap a restore does), without the relaunch.
//
// Purpose: `swapDatabase` = copy beside the database and check, keep a copy of the current one, close, rename with
//   retries, mark the swap for the change list (`markDbSwap`) and hold the papers (`HOLD_RESTORE`).
// Does NOT: validate the source before (the caller does), write meta.json marks of a restore or relaunch the app.
// Owner layer: main (architecture), `features/backups`. Used by the restore (ipc.ts) and by the desk invitation (L3.1a).
// Why: moved verbatim out of the `restoreBackup` handler so the desk invitation reuses the same steps in the same order
//   (validate the copy, backup of the current database, close, rename with retries); the order is the contract.
// Covering test: the Electron comparison of the restore; test/levels-desks.test.ts (the invitation) mocks it.
import fs from 'fs';
import path from 'path';
import { app, dialog } from 'electron';
import { copyDurable } from '../../files';
import { DATA } from '../../app/paths';
import { markDbSwap } from '../../app/meta';
import { store } from '../../app/state';
import { fail } from '../commands';
import { holdDuring } from '../org/sendLane';
import { HOLD_RESTORE, holdAll } from '../autowrite';

/**
 * Swaps `file` (an already validated database) for the live database. The current database is kept as a backup named
 * with `label` first. On success the caller relaunches; on failure the database is as it was.
 */
export const swapDatabase = (file: string, label: string): Promise<{ ok: true } | { ok: false; error: string }> =>
  holdDuring(() => swap(file, label)); // no package leaves while the database is swapped

async function swap(file: string, label: string): Promise<{ ok: true } | { ok: false; error: string }> {
  // first a copy next to the database and a check; the current database is closed only if that succeeded
  const db = path.join(DATA, 'ilh.db'),
    tmp = db + '.restore.tmp';
  try {
    copyDurable(file, tmp);
    const b2 = store.validate(tmp);
    if (b2) throw new Error(b2);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    return fail('Δεν έγινε η επαναφορά, η βάση έμεινε όπως ήταν: ' + (e instanceof Error ? e.message : String(e)));
  }
  // no restore without a copy of the current database: otherwise everything done since that backup would be lost
  // for good
  try {
    store.backup(label);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    return fail(
      'Δεν έγινε η επαναφορά: δεν κρατήθηκε αντίγραφο της τωρινής βάσης πριν από αυτή (' +
        (e instanceof Error ? e.message : String(e)) +
        '). Η βάση έμεινε όπως ήταν. Δες αν ο φάκελος data\\backups γράφεται ή αν ο δίσκος είναι γεμάτος.',
    );
  }
  try {
    store.close();
  } catch {
    /* carry on */
  }
  try {
    for (let i = 0; ; i++) {
      try {
        fs.renameSync(tmp, db);
        break;
      } catch (e) {
        if (i >= 20 || !['EBUSY', 'EPERM', 'EACCES'].includes((e as NodeJS.ErrnoException).code as string)) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
      }
    }
  } catch (e) {
    // the database is reopened as it was, so the app keeps working
    fs.rmSync(tmp, { force: true });
    try {
      await store.open();
    } catch (e2) {
      dialog.showErrorBox('Γραφείο Λοχία', 'Δεν ξανάνοιξε η βάση: ' + String(e2));
      app.exit(1);
    }
    return fail('Δεν έγινε η επαναφορά, η βάση έμεινε όπως ήταν: ' + (e instanceof Error ? e.message : String(e)));
  }
  markDbSwap();
  holdAll(HOLD_RESTORE);
  return { ok: true };
}
