// The words for a folder that cannot be written (the USB stick is out, the drive is missing, the folder is read only).
//
// Purpose: `isRemovable` (does the path look like a stick or another drive), `folderWarn` (the warning when the paper
//   went to the default folder), `dirErrorOf` (a raw `mkdir` / `write` error of a folder as a Greek sentence plus the
//   `DirStop` the screen offers «Ξαναδοκίμασε» and «Γράψε σε άλλο φάκελο…» for).
// Does NOT: write a file, choose a folder or change a saved folder (the choice «this time only» is `ExportOpts.dir`).
// Owner layer: main (architecture), `features/exports`. Pure but for `dirUsable` (a stat of the disk).
// Why: the clerk saw `ENOENT: no such file or directory, mkdir 'E:\…'` when the stick was out and no paper could be
//   printed (P-173, PR 2.27). A lock by Excel stays the `LockedError` message of `files.ts`.
// Covering test: test/pr227-dir-problem.test.ts.
import type { DirStop } from '../../../shared/ipc/results';
import { dirUsable } from './keptTpl';

/** Error codes that say the folder or its drive is the problem (not a file open in Excel). */
const DIR_CODES = ['ENOENT', 'ENOTDIR', 'EROFS', 'ENODEV', 'ENXIO', 'EIO', 'EPERM', 'EACCES'];
/** Codes that never mean a lock: the drive or the folder is not there. */
const GONE_CODES = ['ENOENT', 'ENOTDIR', 'EROFS', 'ENODEV', 'ENXIO', 'EIO'];

/**
 * Does the path look like a USB stick or another drive? A Windows drive other than the system drive, or a mount point of
 * a stick on Linux and macOS. A folder of the system drive and a network path (`\\server`) are not.
 * @param dir a folder path
 * @param platform `process.platform` (a parameter for the test)
 * @param systemDrive the Windows system drive letter, e.g. `C`
 */
export function isRemovable(dir: string, platform: string = process.platform, systemDrive = 'C'): boolean {
  if (platform === 'win32' || /^[A-Za-z]:[\\/]/.test(dir)) {
    const m = /^([A-Za-z]):/.exec(dir);
    return !!m && m[1].toUpperCase() !== systemDrive.toUpperCase();
  }
  return /^\/(?:media|mnt|Volumes|run\/media)\//.test(dir);
}

/** The sentence for a folder that is not there: «Το USB δεν είναι στη θέση του» when it is a stick, else the folder named. */
export function missingText(dir: string, usb: boolean): string {
  return usb
    ? "Το USB δεν είναι στη θέση του. Βάλ' το και πάτα «Ξαναδοκίμασε». Φάκελος: " + dir
    : 'Ο φάκελος ' + dir + ' δεν βρέθηκε ή δεν γράφεται. Φάκελος: ' + dir;
}

/**
 * The warning of an export that went to the default folder because the wanted folder cannot be made.
 * @param wanted the folder the user chose (before the month folder)
 * @param usb true when `wanted` looks like a stick
 * @param fallback the folder the paper went to
 * @param plain the older sentence (kept for a folder that is not a stick)
 */
export const folderWarn = (wanted: string, usb: boolean, fallback: string, plain: string): string =>
  usb
    ? 'Το USB δεν είναι στη θέση του (' +
      wanted +
      '). Το χαρτί γράφτηκε στο ' +
      fallback +
      ". Βάλε το USB και βγάλ' το ξανά για να πάει εκεί."
    : plain;

/**
 * A failure of a write in `dir` as a Greek sentence and the stop the screen offers choices for.
 * @param e the error `writeAll` threw
 * @param dir the folder the write was for
 * @param usable `dirUsable` (a parameter for the test)
 * @returns undefined when the error is not about the folder (a lock, a bad file, a full disk): the caller keeps its own text
 */
export function dirErrorOf(
  e: unknown,
  dir: string,
  usable: (d: string) => boolean = dirUsable,
): { error: string; dirStop: DirStop } | undefined {
  const err = e as { code?: string; syscall?: string } | null;
  if (!err || typeof err.code !== 'string' || !DIR_CODES.includes(err.code)) return undefined;
  // EPERM / EACCES with the folder there are a locked or protected file, not a missing folder
  if (!GONE_CODES.includes(err.code) && err.syscall !== 'mkdir' && usable(dir)) return undefined;
  const usb = isRemovable(dir);
  return { error: missingText(dir, usb), dirStop: { dir, usb } };
}

/** The warning of a print made from a temp file because the folder of the paper is not there. */
export const tempPrintWarn = (dir: string, usb: boolean): string =>
  (usb ? 'Το USB δεν είναι στη θέση του.' : 'Ο φάκελος ' + dir + ' δεν βρέθηκε.') +
  ' Το χαρτί δεν σώθηκε· μόνο τυπώνεται. Φάκελος: ' +
  dir;

/** A write that failed because of the folder: carries the stop the screen offers choices for. */
export class DirWriteError extends Error {
  constructor(
    message: string,
    public dirStop: DirStop,
  ) {
    super(message);
  }
}
