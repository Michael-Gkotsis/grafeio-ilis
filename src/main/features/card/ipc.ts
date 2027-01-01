// The IPC handlers of «Εξαγωγή ατομικής καρτέλας».
//
// Purpose: `registerCardIpc` registers `cardPreview` (the real file as pages, nothing on disk) and `cardExport`
//   (Excel, PDF or the print window, all three from the same made file, day = today), with one history line.
// Does NOT: decide what goes on the card (core/card) or draw the sheet (main/excelCard.ts).
// Owner layer: main (architecture), `features/card`. Imports the exports and print features through their index.
// Why: the private rows reach main only in `pick.private` of one call; nothing here saves them.
// Covering test: test/card-export-ipc.test.ts, test/ipc-guards.test.ts.
import path from 'path';
import type { CardPick, CardWho } from '../../../core/card';
import { nowHM, today } from '../../../shared/dates';
import { readMeta } from '../../app/meta';
import { store } from '../../app/state';
import { LockedError } from '../../files';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { made } from '../exports';
import { previewOf } from '../print';
import { paperOut } from './out';
import { auditText, CARD_PRINT } from './words';

const makeCard = (who: CardWho, pick: CardPick) => made('personCard', today(), store.state, undefined, { who, pick });

/** Registers `cardPreview(who, pick)` and `cardExport(who, pick, how)`. */
export function registerCardIpc() {
  handle('cardPreview', async (_e, who, pick) => {
    try {
      const card = await makeCard(who, pick);
      return await previewOf(card, readMeta().printPrefs?.[CARD_PRINT], undefined, CARD_PRINT);
    } catch (e) {
      return fail(e);
    }
  });
  handle('cardExport', async (_e, who, pick, how) => {
    try {
      const card = await makeCard(who, pick);
      const file = await paperOut(card, how, CARD_PRINT);
      if (file === null) return null;
      store.addAudit(
        {
          at: nowHM(),
          day: today(),
          text: auditText(store.state, who, pick, today(), how),
          files: [path.basename(file)],
          source: 'app',
          undoable: false,
        },
        null,
      );
      return { ok: true as const, file, warnings: card.warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
    }
  });
}
