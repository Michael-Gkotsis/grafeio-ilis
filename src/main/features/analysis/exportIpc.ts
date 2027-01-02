// The IPC handler of «Αποθήκευση σε Excel» of a ready analysis (L25.5).
//
// Purpose: `registerAnalysisExportIpc` registers `exportAnalysis`: checks what the screen sent, makes the book in the Excel
//   bundle, writes it as a NEW file into the output folder and opens it. With `print` the file goes to a temp folder
//   and opens in the print window instead (printBook.ts).
// Does NOT: build the sheets (main/excelAnalysis.ts), compute any table (the screen did) or read any office.
// Owner layer: main (architecture), `features/analysis`. Imports app/*, `features/exports` only through its index.
// Why: the file is made from the tables of the screen, so it works in every scope (also a read-only one); a file the user
//   has open in Excel stops with the same sentence as the other papers.
// Covering test: test/excel-analysis.test.ts (the book), test/ipc-contract.test.ts (the channel).
import crypto from 'crypto';
import { app, shell } from 'electron';
import { isIsoDate } from '../../ipc/guards';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { LockedError, writeAll } from '../../files';
import { handle } from '../../ipc/handle';
import { off } from '../../offload';
import { fail } from '../commands';
import { excel } from '../exports';
import { printPreview } from '../print';
import { FIT_WARNING, printBook } from './printBook';
import { MAX_PARTS, soundPart } from './sound';

/** Registers `exportAnalysis(title, parts, date)`: «ΑΝΑΛΥΣΗ <ΤΙΤΛΟΣ> dd-mm-yyyy.xlsx», opened in Excel when written. */
export function registerAnalysisExportIpc() {
  handle('exportAnalysis', async (_e, title, parts, date, print) => {
    try {
      const sound =
        typeof title === 'string' &&
        isIsoDate(date) &&
        Array.isArray(parts) &&
        parts.length > 0 &&
        parts.length <= MAX_PARTS &&
        parts.every(soundPart);
      if (!sound) return fail('Δεν έγινε η αποθήκευση: λάθος στοιχεία.');
      const s = store.state;
      // a table of a year has thousands of cells: made on the Excel thread, so the window does not stop
      const r = await off('analysisBook', [title, parts, date], () => excel().analysisBook(title, parts, date, s), s);
      if (print) {
        const p = await printBook(app.getPath('temp'), crypto.randomUUID(), r, (file, drop) =>
          printPreview(file, undefined, false, false, [], drop, FIT_WARNING),
        );
        return p.ok ? { ...p, warnings: [] as string[] } : p;
      }
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      shell.openPath(out);
      return { ok: true as const, file: out, warnings: [] as string[] };
    } catch (e) {
      return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
    }
  });
}
