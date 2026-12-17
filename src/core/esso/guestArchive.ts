// The archive of a hosted series at «Τέλος ΕΣΣΟ…»: its name, folder, count and the words of the check line (PF.1).
//
// Purpose: `guestArchiveName`, `guestArchiveDir`, `guestMen`, `archiveSep`, `archiveLine`, `NO_ARCHIVE_LINE`.
// Does NOT: touch a disk (src/main/features/esso/endArchive.ts writes it) or call the api.
// Owner layer: core/esso (pure; main and the renderer both read it).
// Why: the screen shows the folder the archive will get, and main makes it; both must say the same name.
// Covering test: test/pf1-end-archive.test.ts.
import type { ISODate } from '../lib/dates';
import type { GuestEsso } from '../model/documents';
import type { AppState } from '../model/state';
import { archiveDirName, parseEsso } from './esso';
import { guestOf, guestWord } from './guests';

/** The manifest name: «ΕΣΣΟ 2027 Α΄ (φιλοξενία)». */
export const guestArchiveName = (g: Pick<GuestEsso, 's' | 'y'>): string => guestWord(g) + ' (φιλοξενία)';

/** The archive folder name `writeArchive` makes for the series on `day`: «ΕΣΣΟ 2027 Α΄ (φιλοξενία) (έως 05-02-2027)». */
export const guestArchiveDir = (g: Pick<GuestEsso, 's' | 'y'>, day: ISODate): string =>
  archiveDirName(guestArchiveName(g), day);

/**
 * The guest men in the strength of the series `name` names; every guest man when the name has no series.
 * @param s the state to count in
 */
export function guestMen(s: Pick<AppState, 'people' | 'settings'>, name: string): number {
  const e = parseEsso(name);
  return s.people.filter((p) => {
    const g = guestOf(s.settings, p);
    return !!g && (!e || (g.s === e.s && g.y === e.y));
  }).length;
}

/** The separator the root already uses (`\` on Windows), else `/`. */
export const archiveSep = (root: string): string => (root.includes('\\') && !root.includes('/') ? '\\' : '/');

/** The text of the row «Αρχείο» when the data go to the archive. */
export const archiveLine = (root: string, g: Pick<GuestEsso, 's' | 'y'>, day: ISODate): string =>
  'Τα δεδομένα της ' +
  guestWord(g) +
  ' πάνε στο αρχείο: ' +
  root.replace(/[\\/]+$/, '') +
  archiveSep(root) +
  guestArchiveDir(g, day);

/** The text of the row «Αρχείο» when the user chose no archive. */
export const NO_ARCHIVE_LINE = 'Χωρίς αρχείο: οι στρατιώτες μένουν στη βάση ως εκτός δύναμης.';
