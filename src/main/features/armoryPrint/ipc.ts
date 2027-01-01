// The IPC handlers of «Εκτύπωση…» of the weapons room.
//
// Purpose: `registerArmoryPrintIpc` registers `armoryPreview` (the real file as pages, nothing on disk) and `armoryExport`
//   (Excel, PDF or the print window, from the same made file), with one history line.
// Does NOT: draw the plan (the window sends a PNG) or lay out a sheet (main/excelArmory.ts).
// Owner layer: main (architecture), `features/armoryPrint`.
// Why: the window's drawing goes into a file as it is, so only a real PNG gets through; without it the table is printed.
// Covering test: test/armory-print-ipc.test.ts.
import path from 'path';
import type { WeaponPaper } from '../../../core/armory/paper';
import { nowHM, today } from '../../../shared/dates';
import { readMeta } from '../../app/meta';
import { store } from '../../app/state';
import { LockedError } from '../../files';
import { handle } from '../../ipc/handle';
import { isPngPicture } from '../../shared/images/png';
import { paperOut } from '../card';
import { fail } from '../commands';
import { made } from '../exports';
import { previewOf } from '../print';
import { ARMORY_PRINT, auditText } from './words';

const makeArmory = (paper: WeaponPaper) => {
  const pics = (paper.pics ?? []).filter((p) => isPngPicture(p.png));
  return made('weaponPlans', paper.day, store.state, undefined, { armory: { ...paper, pics } });
};

/** Registers `armoryPreview(paper)` and `armoryExport(paper, how)`. */
export function registerArmoryPrintIpc() {
  handle('armoryPreview', async (_e, paper) => {
    try {
      const book = await makeArmory(paper);
      return await previewOf(
        book,
        readMeta().printPrefs?.[ARMORY_PRINT[paper.what]],
        undefined,
        ARMORY_PRINT[paper.what],
      );
    } catch (e) {
      return fail(e);
    }
  });
  handle('armoryExport', async (_e, paper, how) => {
    try {
      const book = await makeArmory(paper);
      const file = await paperOut(book, how, ARMORY_PRINT[paper.what]);
      if (file === null) return null;
      store.addAudit(
        {
          at: nowHM(),
          day: today(),
          text: auditText(paper, how),
          files: [path.basename(file)],
          source: 'app',
          undoable: false,
        },
        null,
      );
      return { ok: true as const, file, warnings: book.warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
    }
  });
}
