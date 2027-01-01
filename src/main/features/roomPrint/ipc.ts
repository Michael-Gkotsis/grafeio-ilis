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
import { roomsScope } from '../org';
import { previewOf } from '../print';
import { auditText, officeFileName, ROOMS_PRINT } from './words';

// The file of another office reads its copy (its unit lines, signatures and header) and has its name.
const makeRooms = async (paper: RoomPaper) => {
  const pics = (paper.pics ?? []).filter((p) => isPngPicture(p.png));
  const from = paper.scope ? await roomsScope(paper.scope, paper.day, paper.only) : { state: store.state };
  // a total has no one drawing and no list of θάλαμοι: its paper is the coverage
  if (from.table && paper.what !== 'cover') throw new Error('Η κάτοψη και τα καρτελάκια βγαίνουν από ένα γραφείο.');
  const book = await made('roomPlans', paper.day, from.state, undefined, {
    rooms: { ...paper, pics },
    table: from.table,
  });
  const name = from.office ? officeFileName(book.name, from.office) : book.name;
  return { ...book, name };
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
      // as with the other papers of a copy, the history of this office does not note them
      if (!paper.scope)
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
