// The IPC handler of «Αποθήκευση σε Excel» of a ready analysis (L25.5).
//
// Purpose: `registerAnalysisExportIpc` registers `exportAnalysis`: checks what the screen sent, makes the book in the Excel
//   bundle, writes it as a NEW file into the output folder and opens it.
// Does NOT: build the sheets (main/excelAnalysis.ts), compute any table (the screen did) or read any office.
// Owner layer: main (architecture), `features/analysis`. Imports app/*, `features/exports` only through its index.
// Why: the file is made from the tables of the screen, so it works in every scope (also a read-only one); a file the user
//   has open in Excel stops with the same sentence as the other papers.
// Covering test: test/excel-analysis.test.ts (the book), test/ipc-contract.test.ts (the channel).
import { shell } from 'electron';
import { isIsoDate } from '../../ipc/guards';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { LockedError, writeAll } from '../../files';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { excel } from '../exports';

const MAX_PARTS = 40;
const isRow = (r: unknown): boolean =>
  Array.isArray(r) && r.every((v) => typeof v === 'string' || typeof v === 'number');
/** Only the plain number formats the screen uses: «0», «0.0», «0.00», each with a «%» or not. */
const isFormats = (f: unknown): boolean =>
  f === undefined ||
  (Array.isArray(f) && f.every((v) => v === null || (typeof v === 'string' && /^0(\.0{1,2})?("%")?$/.test(v))));

/** Registers `exportAnalysis(title, parts, date)`: «ΑΝΑΛΥΣΗ <ΤΙΤΛΟΣ> dd-mm-yyyy.xlsx», opened in Excel when written. */
export function registerAnalysisExportIpc() {
  handle('exportAnalysis', async (_e, title, parts, date) => {
    try {
      const sound =
        typeof title === 'string' &&
        isIsoDate(date) &&
        Array.isArray(parts) &&
        parts.length > 0 &&
        parts.length <= MAX_PARTS &&
        parts.every(
          (p) =>
            typeof p?.title === 'string' &&
            isRow(p.heads) &&
            Array.isArray(p.rows) &&
            p.rows.every(isRow) &&
            (p.span === undefined || typeof p.span === 'string') &&
            isFormats(p.colFormats) &&
            isFormats(p.rowFormats),
        );
      if (!sound) return fail('Δεν έγινε η αποθήκευση: λάθος στοιχεία.');
      const r = await excel().analysisBook(title, parts, date, store.state);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      shell.openPath(out);
      return { ok: true as const, file: out, warnings: [] as string[] };
    } catch (e) {
      return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
    }
  });
}
