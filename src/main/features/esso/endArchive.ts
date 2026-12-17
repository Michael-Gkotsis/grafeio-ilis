// The archive of a hosted series, written just before «Τέλος ΕΣΣΟ…» (PF.1, Michael 17/12, mockup A28 line «Αρχείο»).
//
// Purpose: `endArchive(root, name)` = settle the Excel writes, then write the archive folder of the WHOLE current database
//   and its bound files, exactly like «Αρχείο τωρινής» of «Νέα ΕΣΣΟ», with the manifest `name` the screen gives, `guest: true`
//   and `people` = the guest men of that series in the strength.
// Does NOT: end the series or move a man (the command `leaveStrength` with `esso` does it, after this answered ok), or pick the folder.
// Owner layer: main (architecture), `features/esso`. Imports `archive.ts`, `guard.ts` and the pure ΕΣΣΟ rules.
// Why: the archive must hold the data BEFORE the end, so the screen asks this first and runs the command only on `ok`.
// Covering test: test/pf1-end-archive.test.ts (the pure parts, core/esso/guestArchive.ts), the Electron comparison for the flow.
import { writableDir } from '../../app/paths';
import { serial } from '../../app/serial';
import { msgOf } from '../../app/errors';
import { store } from '../../app/state';
import { guestMen } from '../../../core/esso/guestArchive';
import { archiveNow, settleAuto } from './archive';
import { essoBusy, okEssoDir } from './guard';

/** Longest name accepted (the folder name is made from it). */
const MAX_NAME = 120;

/**
 * Writes the archive of a hosted series.
 * @param root a folder the user picked (or the archive root); anything else is refused
 * @param name the manifest name, e.g. «ΕΣΣΟ 2027 Α΄ (φιλοξενία)»
 * @returns `{ ok: true, dir }`, or `{ ok: false, error }` in Greek; on an error nothing was written
 */
export async function endArchive(
  root: string,
  name: string,
): Promise<{ ok: true; dir: string } | { ok: false; error: string }> {
  if (typeof name !== 'string' || !name.trim() || name.length > MAX_NAME)
    return { ok: false, error: 'Λείπει το όνομα της ΕΣΣΟ για το αρχείο.' };
  if (!okEssoDir(root)) return { ok: false, error: 'Άγνωστος φάκελος για το αρχείο. Διάλεξέ τον ξανά.' };
  if (essoBusy) return { ok: false, error: 'Γίνεται ήδη αλλαγή ΕΣΣΟ' };
  if (!writableDir(root))
    return { ok: false, error: 'Δεν γράφεται ο φάκελος ' + root + '. Διάλεξε άλλον (π.χ. στα Έγγραφα ή σε USB).' };
  try {
    await settleAuto();
    const people = guestMen(store.state, name);
    const r = await serial(async () => archiveNow(root, { name: name.trim(), people }));
    return { ok: true, dir: r.dir };
  } catch (err) {
    return { ok: false, error: 'Δεν γράφτηκε το αρχείο της ΕΣΣΟ, οπότε δεν έγινε το τέλος: ' + msgOf(err) };
  }
}
