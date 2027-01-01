// The IPC handlers of «Εκτύπωση…» of the θάλαμοι.
//
// Purpose: `registerRoomPrintIpc` registers `roomPreview` (the real file as pages, nothing on disk) and `roomExport`
//   (Excel, PDF or the print window, from the same made file), with one history line.
// Does NOT: draw the plan (the window sends a PNG) or lay out a sheet (main/excelRooms.ts).
// Owner layer: main (architecture), `features/roomPrint`.
// Why: the window's drawing goes into a file as it is, so only a real PNG gets through; without it the list is printed.
// Covering test: test/room-print-ipc.test.ts.
import path from 'path';
import type { RoomPaper } from '../../../core/rooms/paper';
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
import { auditText, ROOMS_PRINT } from './words';

const makeRooms = (paper: RoomPaper) => {
  const pics = (paper.pics ?? []).filter((p) => isPngPicture(p.png));
  return made('roomPlans', paper.day, store.state, undefined, { rooms: { ...paper, pics } });
};

/** Registers `roomPreview(paper)` and `roomExport(paper, how)`. */
export function registerRoomPrintIpc() {
  handle('roomPreview', async (_e, paper) => {
    try {
      const book = await makeRooms(paper);
      return await previewOf(book, readMeta().printPrefs?.[ROOMS_PRINT], undefined, ROOMS_PRINT);
    } catch (e) {
      return fail(e);
    }
  });
  handle('roomExport', async (_e, paper, how) => {
    try {
      const book = await makeRooms(paper);
      const file = await paperOut(book, how, ROOMS_PRINT);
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
