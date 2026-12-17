// The order of the press «Τέλος ΕΣΣΟ στις …»: the archive first, then the ONE command (PF.1, mockup A28 line «Αρχείο»).
//
// Purpose: `ArchiveChoice` (with archive or «Χωρίς αρχείο», and the folder), `endRun` (archive → command, an archive error stops),
//   `archiveMiss` (the gate when the folder is missing).
// Does NOT: call `window.api` itself (the caller passes the two calls), draw anything, or build the command (model/essoEnd.ts).
// Owner layer: renderer/pages/settings. Why: the order and the stop are tested with fake calls, without a render.
// Covering test: test/pf1-end-archive.test.ts.
import { guestArchiveName } from '../../../../core/esso/guestArchive';
import type { GuestEsso } from '../../../../core/model/documents';

/** The choice of the row «Αρχείο»: `on` = write the archive in `root` first. */
export interface ArchiveChoice {
  on: boolean;
  root: string;
}

/** What `endRun` needs: the archive call and the command run. */
export interface EndRunDeps {
  archive: (root: string, name: string) => Promise<{ ok: true; dir: string } | { ok: false; error: string }>;
  run: () => Promise<boolean>;
}

/** `dir` = the archive folder ('' with no archive); `ran: false` = the command did not run (an archive error, or the command refused). */
export type EndRunResult = { ok: true; dir: string } | { ok: false; error: string; ran: boolean };

/** Why the red button is closed because of the archive row, or ''. */
export const archiveMiss = (a: ArchiveChoice): string => (a.on && !a.root ? 'Λείπει: φάκελος για το αρχείο' : '');

/**
 * Writes the archive (when chosen), and only when that is ok runs the command. An archive error stops: the command never runs.
 * A refused command answers `{ ok: false, error: '', ran: false }`: the store already told the user why.
 */
export async function endRun(g: Pick<GuestEsso, 's' | 'y'>, a: ArchiveChoice, d: EndRunDeps): Promise<EndRunResult> {
  let dir = '';
  if (a.on) {
    const r = await d.archive(a.root, guestArchiveName(g));
    if (!r.ok) return { ok: false, error: r.error, ran: false };
    dir = r.dir;
  }
  return (await d.run()) ? { ok: true, dir } : { ok: false, error: '', ran: false };
}
