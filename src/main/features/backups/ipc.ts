// The IPC handlers of the list of backups and the restore.
//
// Purpose: `registerBackupsIpc` registers `listBackups` (the files in `data/backups`) and `restoreBackup` (validate,
//   copy beside the database, keep a copy of the current one, swap the file, relaunch).
// Does NOT: make backups (`store.backup`, `features/autowrite`'s `daily`), copy to a USB (`usbCopy` in features/diag),
//   import a backup or open folders (folders.ts), or open the database at boot (main.ts `recover`).
// Owner layer: main (architecture), `features/backups`. Imports app/*, `db`, `files`, `ipc/handle`, `features/commands`
//   and `features/autowrite`; never main.ts.
// Why: moved verbatim from main.ts (Phase 4.6b), same channels in the same order. The backup names
//   `ilh_YYYY-MM-DD_*.db` and the folder `data/backups` are frozen (CLAUDE.md rule 3); the order of the restore steps
//   (validate, copy, backup of the current database, close, rename with retries, relaunch) is the contract.
// Covering test: test/ipc-contract.test.ts (channels), test/db.test.ts (store.backup, validate);
//   the restore itself is covered by the Electron comparison in the PR (no unit test).
import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { listBackups, lossAfter } from '../../shared/db';
import { BACKUPS } from '../../app/paths';
import { readMeta, writeMeta } from '../../app/meta';
import { store } from '../../app/state';
import { nowParts, today } from '../../../shared/dates';
import { restoreMark, usbDayAfter } from './restoreMark';
import { handle } from '../../ipc/handle';
import { swapDatabase } from './swap';

/** Registers `listBackups` and `restoreBackup`. A restore ends with `app.relaunch()` and `app.exit(0)`. */
export function registerBackupsIpc() {
  handle('listBackups', () => listBackups(BACKUPS));
  // P-222: what the restore loses, from the history of the live database (rows after the day and hour of the copy; the newest 5000)
  handle('restorePlan', (_e, name: string) => {
    const b = listBackups(BACKUPS).find((x) => x.name === path.basename(name));
    if (!b) return { ok: false, error: 'Δεν βρέθηκε το αντίγραφο' };
    return { ok: true, ...lossAfter(store.audit(5000), b.day, b.time) };
  });
  handle('restoreSeen', () => {
    writeMeta({ restoredFrom: undefined });
  });
  handle('restoreBackup', async (_e, name: string) => {
    const file = path.join(BACKUPS, path.basename(name));
    const bad = fs.existsSync(file) ? store.validate(file) : 'Δεν βρέθηκε το αντίγραφο';
    if (bad) return { ok: false, error: 'Το αντίγραφο δεν είναι καλό: ' + bad };
    const swapped = await swapDatabase(file, 'πριν-επαναφορά');
    if (!swapped.ok) return swapped;
    // the next start does not write the papers of today again from the old data (P-222), and the daily copy rule knows
    // the data changed (P-232); a copy from a USB or a file also tells the USB task its day (P-225)
    const info = listBackups(BACKUPS).find((x) => x.name === path.basename(name));
    if (info) {
      const d = nowParts();
      const at = today() + '_' + [d.h, d.mi, d.s].map((n) => String(n).padStart(2, '0')).join('');
      const usb = usbDayAfter(info, readMeta().lastUsb);
      writeMeta({ restoredFrom: restoreMark(info, at), restoredAt: at, ...(usb ? { lastUsb: usb } : {}) });
    }
    app.relaunch();
    app.exit(0);
    return { ok: true };
  });
}
