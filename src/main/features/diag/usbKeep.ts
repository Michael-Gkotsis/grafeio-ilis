// Which old copies on the USB stick go (the stick keeps the last copies of the app only).
//
// Purpose: `usbToDelete` = the names of the app's own `ilh_YYYY-MM-DD_HHMMSS_usb.db` copies beyond the newest `keep`.
// Does NOT: delete a file, list a folder, or touch any other file of the stick (pictures, forms, other copies, user files).
// Owner layer: main (architecture), `features/diag`. Pure.
// Why: the old rule took every `ilh_*.db` of the folder, also a copy the user brought by hand (P-223 b, PR 2.27).
// Covering test: test/pr227-folders.test.ts.

/** The name of a copy the USB button made (frozen: `store.backup('usb')`). */
const USB_COPY = /^ilh_\d{4}-\d{2}-\d{2}_(?:\d{6}_)?usb\.db$/;

/**
 * @param names the file names of the folder on the stick (any files)
 * @param keep how many of the app's own copies stay (the newest by name)
 * @returns the names to delete, oldest last; empty when there are `keep` or fewer
 */
export function usbToDelete(names: string[], keep: number): string[] {
  return names
    .filter((n) => USB_COPY.test(n))
    .sort()
    .reverse()
    .slice(keep);
}
