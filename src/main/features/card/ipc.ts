// The IPC handlers of «Εξαγωγή ατομικής καρτέλας».
//
// Purpose: `registerCardIpc` registers `cardPreview` (the real file as pages, nothing on disk) and `cardExport`
//   (Excel, PDF or the print window, all three from the same made file, day = today), with one history line.
// Does NOT: decide what goes on the card (core/card) or draw the sheet (main/excelCard.ts).
// Owner layer: main (architecture), `features/card`. Imports the exports and print features through their index.
// Why: the private rows reach main only in `pick.private` of one call; nothing here saves them.
// Covering test: test/card-export-ipc.test.ts, test/ipc-guards.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { app, dialog, shell } from 'electron';
import type { CardHow, CardPick, CardWho } from '../../../core/card';
import { nowHM, today } from '../../../shared/dates';
import { outputDir } from '../../app/dirs';
import { readMeta } from '../../app/meta';
import { serial } from '../../app/serial';
import { store, win } from '../../app/state';
import { LockedError } from '../../files';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { made, writePaper, X } from '../exports';
import { previewOf, printPreview } from '../print';
import { writeTempPrint } from '../reports/printOnly';
import { cardPdf } from './pdf';
import { auditText, CARD_PRINT } from './words';

type Card = Awaited<ReturnType<typeof made>>;

const makeCard = (who: CardWho, pick: CardPick) => made('personCard', today(), store.state, undefined, { who, pick });

async function toExcel(card: Card): Promise<string> {
  const hash = await X.zipHash(card.data);
  const w = await serial(() => writePaper(outputDir(), card.name, card.data, hash, false));
  shell.openPath(w.out);
  return w.out;
}

/** `null` = the user closed the save window. */
async function toPdf(card: Card): Promise<string | null> {
  const pick = await dialog.showSaveDialog(win!, {
    title: 'Αποθήκευση PDF',
    defaultPath: path.join(outputDir(), card.name.replace(/\.xlsx$/i, '.pdf')),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (pick.canceled || !pick.filePath) return null;
  const pdf = await cardPdf(card.name, card.data);
  try {
    await fs.promises.writeFile(pick.filePath, pdf);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') throw new LockedError(pick.filePath);
    throw e;
  }
  shell.openPath(pick.filePath);
  return pick.filePath;
}

/** The temp file goes when the print window closes. */
async function toPrint(card: Card): Promise<string> {
  const t = await writeTempPrint(app.getPath('temp'), crypto.randomUUID(), card.name, card.data);
  const p = await printPreview(t.file, undefined, false, false, card.warnings, t.drop, undefined, CARD_PRINT);
  if (!p.ok) throw new Error('Δεν άνοιξε η εκτύπωση: ' + p.error);
  return t.file;
}

const OUT: Record<CardHow, (card: Card) => Promise<string | null>> = { xlsx: toExcel, pdf: toPdf, print: toPrint };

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
      const file = await OUT[how](card);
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
