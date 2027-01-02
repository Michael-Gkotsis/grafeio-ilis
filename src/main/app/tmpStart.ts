// At start: remove the temp files a power cut left in the data folder, the papers folders, the USB folder and (those
// of a print) the temp folder of the OS.
//
// Purpose: `sweepAtStart` collects the folders (data, backups, the output folder, each form's folder, each folder of new
//   Excel files, the folder of the last USB copy) calls `sweepTmp`, then `sweepPrintTemp`.
// Does NOT: remove anything that has not one of the app's own exact temp names (see `main/shared/tmpSweep.ts`).
// Owner layer: main/app. Why: P-176 a, P-223 b (PR 2.27). Covering test: test/pr227-folders.test.ts.
import os from 'os';
import path from 'path';
import { app } from 'electron';
import { ownOsDir } from '../files';
import { sweepPrintTemp, sweepTmp } from '../shared/tmpSweep';
import { outputDir } from './dirs';
import { readMeta } from './meta';
import { BACKUPS, DATA, USB_DIR } from './paths';
import { store } from './state';

/** The folders to look in: only those the app writes into. */
export function sweepDirs(): string[] {
  const set = store.state.settings;
  const own = (d: string | undefined) => ownOsDir(d);
  const usb = readMeta().usbDir;
  return [
    DATA,
    BACKUPS,
    outputDir(),
    ...Object.values(set.forms ?? {}).map((b) => own(b?.dir)),
    ...Object.values(set.newDirs ?? {}).map(own),
    ...(usb ? [path.join(usb, USB_DIR)] : []),
  ].filter(Boolean);
}

/** Runs the sweep once; a failure only logs (a start must never stop for this). */
export function sweepAtStart(): void {
  try {
    // why both: the print window writes in Electron's temp folder, a paper that cannot be saved in Node's
    const gone = [...sweepTmp(sweepDirs()), ...sweepPrintTemp([app.getPath('temp'), os.tmpdir()])];
    if (gone.length) console.log('removed temp files of a stop:', gone.length);
  } catch (e) {
    console.error('tmp sweep', e);
  }
}
