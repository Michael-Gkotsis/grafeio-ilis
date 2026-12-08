// The paths of the setup that are not on this PC: the unit's form files and the output folders.
//
// Purpose: `lostPaths` lists them for the alert of «Σήμερα» (P-224), so the sergeant sees on the first day, not at the
//   first export, that a form file or a drive is missing after the data came from a stick.
// Does NOT: change a setting, make a folder or read Excel; a path of another operating system is ignored, as the
//   exports do (`ownBinding`, `ownOsDir`).
// Owner layer: main (architecture), `features/exports`.
// Why: the data and the kept copies of the forms come across with the USB copy; the unit's files and drives do not.
// Covering test: test/forms-missing-file.test.ts.
import fs from 'fs';
import type { Settings } from '../../../core/model/settings';
import type { LostPath } from '../../../shared/ipc/results';
import { ownBinding, ownOsDir } from '../../files';
import { dirUsable } from './keptTpl';

/**
 * @param s the settings: `forms` (file and folder per form), `outputDir`, `newDirs`
 * @returns one entry per different path: form files that do not exist, folders that do not exist and cannot be made
 */
export function lostPaths(s: Settings): LostPath[] {
  const binds = Object.values(s.forms || {}).map((b) => ownBinding(b));
  const files = binds.flatMap((b) => (b.file && !fs.existsSync(b.file) ? [b.file] : []));
  const dirs = [
    ...binds.map((b) => b.dir),
    ownOsDir(s.outputDir),
    ...Object.values(s.newDirs || {}).map((d) => ownOsDir(d)),
  ].flatMap((d) => (d && !dirUsable(d) ? [d] : []));
  return [
    ...[...new Set(files)].map((path): LostPath => ({ what: 'form', path })),
    ...[...new Set(dirs)].map((path): LostPath => ({ what: 'dir', path })),
  ];
}
