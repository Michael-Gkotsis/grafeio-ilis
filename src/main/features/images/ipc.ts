// The IPC handlers of the header pictures: pick a picture file, read a stored picture for the screen.
//
// Purpose: `registerImagesIpc` registers `pickImage` (file dialog → shrink once → data/eikones/<sha1>.<png|jpg>) and
//   `readImage` (a data URL, or null).
// Does NOT: store or read files itself (shared/images does).
// Owner layer: main (architecture), `features/images`. Imports app/*, ipc/* and shared/images.
// Why: Settings › Επικεφαλίδες and the Έντυπα pictures need a picture from the user's disk.
//   @decision Michael 13/11: document headers with pictures.
// Covering test: test/ipc-contract.test.ts (channels), test/eikones.test.ts (the store).
import { dialog, nativeImage } from 'electron';
import { DATA } from '../../app/paths';
import { win } from '../../app/state';
import { handle } from '../../ipc/handle';
import { addImage, readImage } from '../../shared/images';

/** Registers `pickImage` and `readImage`. */
export function registerImagesIpc() {
  handle('pickImage', async () => {
    const r = await dialog.showOpenDialog(win!, {
      title: 'Διάλεξε εικόνα (έμβλημα, λογότυπο)',
      filters: [{ name: 'Εικόνα PNG ή JPG', extensions: ['png', 'jpg', 'jpeg'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    return addImage(DATA, r.filePaths[0], nativeImage);
  });
  handle('readImage', (_e, id: string) => readImage(DATA, id));
}
