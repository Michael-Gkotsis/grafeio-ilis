// File names of the office exchange.
//
// Purpose: `fileSafe`, `packName`, `PACK_EXT`, `SWAP_DIR`, `READ_DIR`.
// Does NOT: touch the disk.
// Owner layer: main (architecture), `features/org`.
// Why: a package goes to a USB (FAT32) or a shared folder on Windows: characters Windows forbids are replaced.
// Covering test: test/levels-org.test.ts.

export const PACK_EXT = '.gil';
/** An answer from the office above (L2.7). An older app lists only `.gil`, so it never sees a `.gila`. */
export const ANSWER_EXT = '.gila';
/** The folder on the USB and in the shared folder name (the USB one is made inside the folder the user picks). */
export const SWAP_DIR = 'Γραφείο Λοχία - Ανταλλαγή';
/** Inside the shared folder: the packages already read. */
export const READ_DIR = 'Διαβάστηκαν';

/** Replaces the characters Windows forbids in a file name (and control characters) with `_`. */
export const fileSafe = (name: string): string =>
  [...name].map((c) => (c.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(c) ? '_' : c)).join('');

/** `<from> προς <to> dd-mm-yyyy HHMMSS.gil`; `at` = 'YYYY-MM-DDTHH:MM:SS' (seconds missing = 00). */
export function packName(from: string, to: string, at: string, ext: string = PACK_EXT): string {
  const [y, m, d] = at.slice(0, 10).split('-');
  return fileSafe(
    `${from} προς ${to} ${d}-${m}-${y} ${at.slice(11, 13)}${at.slice(14, 16)}${at.slice(17, 19) || '00'}${ext}`,
  );
}

/**
 * `name`, or `name (2)`, `name (3)`… before the extension, for the first one `exists` says is free. Never overwrites.
 * Throws after 999 tries (the caller's `try` turns it into a refusal).
 */
export function freeName(name: string, exists: (candidate: string) => boolean): string {
  if (!exists(name)) return name;
  const dot = name.lastIndexOf('.');
  const base = name.slice(0, dot);
  const ext = name.slice(dot);
  // " (2).gil" sorts before ".gil" in `packFilesIn`; harmless, `takePack` keeps the newest by `meta.at`, so the file
  // order only matters for packages written in the same second
  for (let n = 2; n < 1000; n++) {
    const next = `${base} (${n})${ext}`;
    if (!exists(next)) return next;
  }
  throw new Error('Υπάρχουν πολλά πακέτα με το ίδιο όνομα στον φάκελο.');
}
