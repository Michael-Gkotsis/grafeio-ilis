// At start: remove the temp files a power cut left in the data folder, the papers folders and the USB folder.
//
// Purpose: `sweepAtStart` collects the folders (data, backups, the output folder, each form's folder, each folder of new
//   Excel files, the folder of the last USB copy) and calls `sweepTmp`.
// Does NOT: remove any file that is not a temp file of the app's own safe write (see `main/shared/tmpSweep.ts`).
// Owner layer: main/app. Why: P-176 a, P-223 b (PR 2.27). Covering test: test/pr227-tmp-sweep.test.ts.
import path from 'path';
import { ownOsDir } from '../files';
import { sweepTmp } from '../shared/tmpSweep';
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
    const gone = sweepTmp(sweepDirs());
    if (gone.length) console.log('removed temp files of a stop:', gone.length);
  } catch (e) {
    console.error('tmp sweep', e);
  }
}
