// Removes the temp files that a power cut left next to the real files.
//
// Purpose: `isOwnTmp` (does a file name match the pattern of `tmpOf` in files.ts) and `sweepTmp` (removes those files in
//   some folders, and in their `YYYY-MM` month folders, when they are older than a few minutes). `sweepPrintTemp` does
//   the same for what a print leaves in the temp folder of the OS: folders `grafeio-rep-<id>` and pages
//   `grafeio-print-<uuid>.html`.
// Does NOT: look in other folders, remove any file that does not match the pattern (e.g. `~$…`, `*.restore.tmp`, a user
//   file called `x.tmp`), or remove a young file (a write that is still running).
// Owner layer: main/shared (architecture). Why: `data/ilh.db.<n>.tmp`, `ΗΚΑΙ ….xlsx.<n>.tmp` and `ilh_…_usb.db.<n>.tmp` stayed for
//   ever (P-176 a, P-223 b, PR 2.27). `tmpOf` writes `<file>.<pid>[-<thread>].<n>.tmp`.
// Covering test: test/pr227-folders.test.ts, test/tmp-print-leftovers.test.ts.
import fs from 'fs';
import path from 'path';

/** The pattern of `tmpOf` (files.ts) after an app file: `<name>.db|xlsx|docx|json.<pid>[-<thread>].<n>.tmp`. */
const OWN_TMP = /\.(?:db|xlsx|xlsm|docx|json)\.\d+(?:-\d+)?\.\d+\.tmp$/i;
/** The month folders of the papers. */
const MONTH = /^\d{4}-\d{2}$/;
/** A write takes seconds; a file older than this is a leftover. */
export const TMP_MIN_AGE_MS = 10 * 60 * 1000;

/** True when `name` (a file name, no folder) is a temp file of the app's own safe write. */
export const isOwnTmp = (name: string): boolean => OWN_TMP.test(name);

/**
 * Removes the leftovers in `dirs` and in their month folders `YYYY-MM`. A folder that cannot be read (the stick is out) is
 * skipped; nothing here throws.
 * @param dirs folders to look in (not their other subfolders)
 * @param now the time in ms (a parameter for the test)
 * @param minAge the age in ms a file needs
 * @returns the full paths that were removed
 */
export function sweepTmp(dirs: string[], now: number = Date.now(), minAge: number = TMP_MIN_AGE_MS): string[] {
  const removed: string[] = [];
  const sweepOne = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isFile() || !isOwnTmp(e.name)) continue;
      const file = path.join(dir, e.name);
      try {
        if (now - fs.statSync(file).mtimeMs < minAge) continue;
        fs.rmSync(file, { force: true });
        removed.push(file);
      } catch {
        /* open or protected: the next start tries again */
      }
    }
  };
  for (const dir of new Set(dirs)) {
    try {
      sweepOne(dir);
      for (const e of fs.readdirSync(dir, { withFileTypes: true }))
        if (e.isDirectory() && MONTH.test(e.name)) sweepOne(path.join(dir, e.name));
    } catch {
      /* folder not there */
    }
  }
  return removed;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** The folder of `writeTempPrint`: its id is a UUID, or 12 hex digits (paperWrite.ts). */
const PRINT_DIR = new RegExp(`^grafeio-rep-(?:${UUID}|[0-9a-f]{12})$`);
/** The page of a print window (features/print/preview.ts). */
const PRINT_PAGE = new RegExp(`^grafeio-print-${UUID}\\.html$`);

/**
 * Removes what a print of an earlier run left in `dirs` (the temp folder of the OS): the sheets can hold names. Only a
 * folder or a file with exactly one of the two names goes, and only when it is old enough; nothing here throws.
 * @returns the full paths that were removed
 */
export function sweepPrintTemp(dirs: string[], now: number = Date.now(), minAge: number = TMP_MIN_AGE_MS): string[] {
  const removed: string[] = [];
  for (const dir of new Set(dirs)) {
    try {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const own = e.isDirectory() ? PRINT_DIR.test(e.name) : e.isFile() && PRINT_PAGE.test(e.name);
        if (!own) continue;
        const full = path.join(dir, e.name);
        try {
          if (now - fs.statSync(full).mtimeMs < minAge) continue;
          fs.rmSync(full, { recursive: e.isDirectory(), force: true });
          removed.push(full);
        } catch (err) {
          console.error('print temp not removed', err);
        }
      }
    } catch {
      /* folder not there */
    }
  }
  return removed;
}
