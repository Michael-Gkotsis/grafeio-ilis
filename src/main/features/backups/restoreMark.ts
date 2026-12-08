// The «restored from» mark of meta.json: written before the relaunch of a restore, read at the next start.
//
// Purpose: `restoreMark` builds the mark, `heldAtStart` tells when the first start after a restore must keep the papers
//   of today from being written again, `usbDayAfter` is the day the USB task shows after a restore.
// Does NOT: read or write meta.json (ipc.ts and app/boot.ts do) or write any paper (autowrite does).
// Owner layer: main (architecture), `features/backups`.
// Why: P-222. After a restore the data are older than the papers of today; writing them again from the old data
//   puts the old numbers on a paper that is already printed.
// Covering test: test/backups-restore.test.ts.
import type { BackupInfo, RestoredFrom } from '../../../shared/ipc/backups';
import { IMPORT_LABEL } from '../../shared/db';

/**
 * The mark for the restore of `b` at the moment `at`.
 * @param at `YYYY-MM-DD_HHMMSS` (local), the form of a backup name; the daily copy rule compares with it
 */
export const restoreMark = (b: BackupInfo, at: string): RestoredFrom => ({
  name: b.name,
  day: b.day,
  time: b.time ?? '',
  at,
});

/** True when the start must call `holdPastForms`: the mark is there and no start has used it yet. */
export const heldAtStart = (m: { restoredFrom?: RestoredFrom }): boolean => !!m.restoredFrom && !m.restoredFrom.held;

/**
 * The day to show as «Αντίγραφο σε USB» after the restore of a copy from a USB or a file brought in (P-225): the day of
 * the copy, so the task does not say «ποτέ» on a new PC.
 * @param lastUsb the day in meta.json now (undefined = never)
 * @returns the new day, or undefined when nothing changes (another kind of copy, or a later day is there already)
 */
export function usbDayAfter(b: BackupInfo, lastUsb: string | undefined): string | undefined {
  const fromUsb = b.label === 'usb' || b.label.startsWith(IMPORT_LABEL);
  return fromUsb && (!lastUsb || lastUsb < b.day) ? b.day : undefined;
}
