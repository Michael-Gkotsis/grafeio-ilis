// File names of the office exchange.
//
// Purpose: `fileSafe`, `packName`, `PACK_EXT`, `SWAP_DIR`, `READ_DIR`.
// Does NOT: touch the disk.
// Owner layer: main (architecture), `features/org`.
// Why: a package goes to a USB (FAT32) or a shared folder on Windows: characters Windows forbids are replaced.
// Covering test: test/levels-org.test.ts.

export const PACK_EXT = '.gil';
/** The folder on the USB and in the shared folder name (the USB one is made inside the folder the user picks). */
export const SWAP_DIR = 'Γραφείο Λοχία - Ανταλλαγή';
/** Inside the shared folder: the packages already read. */
export const READ_DIR = 'Διαβάστηκαν';

/** Replaces the characters Windows forbids in a file name (and control characters) with `_`. */
export const fileSafe = (name: string): string =>
  [...name].map((c) => (c.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(c) ? '_' : c)).join('');

/** `<from> προς <to> dd-mm-yyyy HHMM.gil`; `at` = 'YYYY-MM-DDTHH:MM:SS'. */
export function packName(from: string, to: string, at: string): string {
  const [y, m, d] = at.slice(0, 10).split('-');
  return fileSafe(`${from} προς ${to} ${d}-${m}-${y} ${at.slice(11, 13)}${at.slice(14, 16)}${PACK_EXT}`);
}
