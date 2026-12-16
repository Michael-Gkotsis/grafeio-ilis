// The folder dialog for a USB stick (moved out of ipc.ts in L3.3b so the desk exchange can ask for the stick too).
//
// Purpose: `pickUsb`.
// Does NOT: write a file on the stick.
// Owner layer: main (architecture), `features/org`.
// Why: the packages, the answers and the desk files all go into `Γραφείο Λοχία - Ανταλλαγή` inside the folder the user picks.
// Covering test: the dialog is covered by the Electron run in the PR; the contract by test/ipc-contract.test.ts.
import fs from 'fs';
import { dialog } from 'electron';
import { readMeta, writeMeta } from '../../app/meta';
import { win } from '../../app/state';

/** Asks for a folder; the USB choice is remembered like the USB copy does (`meta.usbDir`). `null` = the dialog was closed. */
export async function pickUsb(): Promise<string | null> {
  const m = readMeta();
  const r = await dialog.showOpenDialog((win ?? undefined)!, {
    title: 'Διάλεξε το USB (ή φάκελο)',
    defaultPath: m.usbDir && fs.existsSync(m.usbDir) ? m.usbDir : undefined,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  writeMeta({ usbDir: r.filePaths[0] });
  return r.filePaths[0];
}
