// Removes the temp files that a power cut left next to the real files.
//
// Purpose: `isOwnTmp` (does a file name match the pattern of `tmpOf` in files.ts) and `sweepTmp` (removes those files in
//   some folders, and in their `YYYY-MM` month folders, when they are older than a few minutes).
// Does NOT: look in other folders, remove any file that does not match the pattern (e.g. `~$…`, `*.restore.tmp`, a user
//   file called `x.tmp`), or remove a young file (a write that is still running).
// Owner layer: main/shared (architecture). Why: `data/ilh.db.<n>.tmp`, `ΗΚΑΙ ….xlsx.<n>.tmp` and `ilh_…_usb.db.<n>.tmp` stayed for
//   ever (P-176 a, P-223 b, PR 2.27). `tmpOf` writes `<file>.<pid>[-<thread>].<n>.tmp`.
// Covering test: test/pr227-tmp-sweep.test.ts.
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
