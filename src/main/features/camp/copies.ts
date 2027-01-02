// The locked drawing of the camp in the copies of the user.
//
// Purpose: `CAMP_FILE`, `copyCamp` («Αντίγραφο σε USB»), `bringCamp` («Φέρε τα δεδομένα από αντίγραφο…»),
//   `pickFolder` (where «Διάλεξε αρχείο…» starts).
// Does NOT: open or decrypt the file: it is copied as it is. It goes into no package, ΕΣΣΟ archive or daily backup.
// Owner layer: main (architecture), `features/camp`. No Electron.
// Why: the drawing is a file of its own, so a copy of the database alone would lose it.
// Covering test: test/camp-file.test.ts.
import fs from 'fs';
import path from 'path';
import { copyDurable } from '../../files';

/** The name of the locked file in `data/` and in the USB folder. */
export const CAMP_FILE = 'stratopedo.gls';

/** The drawing of `dataDir` into the backup folder `to`, over an older copy; nothing when there is no drawing. */
export function copyCamp(dataDir: string, to: string): void {
  const from = path.join(dataDir, CAMP_FILE);
  if (fs.existsSync(from)) copyDurable(from, path.join(to, CAMP_FILE));
}

/** The drawing next to a chosen backup into `dataDir`, only when `dataDir` has none. */
export function bringCamp(backupDir: string, dataDir: string): void {
  const from = path.join(backupDir, CAMP_FILE);
  const to = path.join(dataDir, CAMP_FILE);
  if (fs.existsSync(from) && !fs.existsSync(to)) copyDurable(from, to);
}

/**
 * The folder where the choice of a drawing file starts: `dataDir` when it has an earlier drawing with a dated name
 * («Ξεκίνα από την αρχή») and no drawing is open, so the user finds it; else `documents`.
 */
export function pickFolder(dataDir: string, documents: string, isOpen: boolean): string {
  const dated = !isOpen && fs.readdirSync(dataDir).some((name) => /^stratopedo-.+\.gls$/.test(name));
  return dated ? dataDir : documents;
}
