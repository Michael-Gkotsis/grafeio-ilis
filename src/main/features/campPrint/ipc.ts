// The IPC handlers of «Εκτύπωση…» of the camp.
//
// Purpose: `registerCampPrintIpc` registers `campPreview` (the real file as pages, nothing on disk) and `campPrint` (the
//   print window on a temp file that goes when the window closes), with one history line.
// Does NOT: write an Excel or PDF of the camp anywhere (that would be an unlocked copy on the disk), take the sketches
//   from the window, draw (the window sends PNG pictures) or lay out the sheet (main/excelCamp.ts).
// Owner layer: main (architecture), `features/campPrint`.
// Why: the sketches come from the open drawing in main, so a locked drawing prints nothing; the history line and the
//   file name carry no sketch and no place.
// Covering test: test/camp-print-ipc.test.ts.
import type { CampPaper } from '../../../core/camp/paper';
import { withBelow } from '../../../core/org';
import { nowHM, today } from '../../../shared/dates';
import { readMeta } from '../../app/meta';
import { store } from '../../app/state';
import { handle } from '../../ipc/handle';
import { isPngPicture } from '../../shared/images/png';
import type { CampService } from '../camp';
import { paperOut } from '../card';
import { fail } from '../commands';
import { made } from '../exports';
import { poolsNow } from '../org/poolCache';
import { previewOf } from '../print';

/** The key of the saved print choices (`meta.json` printPrefs). */
const KEY = 'ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ';
const LOCKED = 'Το σχέδιο είναι κλειδωμένο.';
const AUDIT = 'Εκτύπωση: Σχέδιο στρατοπέδου';

/** The made file of the paper, or null while the drawing is locked. */
async function makeCamp(camp: CampService, paper: CampPaper) {
  const plans = camp.plansNow();
  if (!plans) return null;
  const pics = paper.pics.filter((p) => isPngPicture(p.png));
  // «Χωρίς θέσεις» carries the day it is printed, not the day of the screen
  const day = paper.show === 'plain' ? today() : paper.day;
  // the soldiers of the offices below can hold a seat of a place, as on the screen
  const state = withBelow(store.state, poolsNow());
  return made('campPlan', day, state, undefined, { camp: { paper: { ...paper, day, pics }, plans } });
}

/** Registers `campPreview(paper)` and `campPrint(paper)` on the camp's own service. */
export function registerCampPrintIpc(camp: CampService) {
  handle('campPreview', async (_e, paper) => {
    try {
      const book = await makeCamp(camp, paper);
      if (!book) return { ok: false as const, error: LOCKED };
      return await previewOf(book, readMeta().printPrefs?.[KEY], undefined, KEY);
    } catch (e) {
      return fail(e);
    }
  });
  handle('campPrint', async (_e, paper) => {
    try {
      const book = await makeCamp(camp, paper);
      if (!book) return { ok: false as const, error: LOCKED };
      // why noPdf: the window's «PDF…» would leave an unlocked file of the locked sketch
      const file = (await paperOut({ ...book, noPdf: true }, 'print', KEY))!;
      store.addAudit({ at: nowHM(), day: today(), text: AUDIT, files: [], source: 'app', undoable: false }, null);
      return { ok: true as const, file, warnings: book.warnings };
    } catch (e) {
      return fail(e);
    }
  });
}
