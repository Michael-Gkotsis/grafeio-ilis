// «Εκτύπωση» of the table of the page «Αναλύσεις»: the book lives in a temp folder only while the print window is open.
//
// Purpose: `printBook` writes the book there and hands it to the print window; the window removes it when it closes.
//   `FIT_WARNING` = the line of the box «Πρόσεξε πριν τυπώσεις» for a table with letters under 7 pt on A4.
// Does NOT: make the book (main/excelAnalysis.ts) or open the window (features/print).
// Owner layer: main (architecture), `features/analysis`; no Electron, so a test can run it.
// Why: a printout must not leave a file in the papers folder (as «Μόνο εκτύπωση» of a form).
// Covering test: test/tableview-print.test.ts.
import { writeTempPrint } from '../reports/printOnly';

/** The sentence for a table that does not fit A4 with letters that can be read. */
export const FIT_WARNING = 'Ο πίνακας δεν χωρά σε Α4 με γράμματα 7 στιγμών ή μεγαλύτερα. Βγάλε στήλες.';

type Opened = { ok: true } | { ok: false; error: string };

/**
 * @param unique a name no other run uses
 * @param open opens the print window; it calls `drop` when the window is gone or did not open
 * @returns the file that was written, or the error of the window
 */
export async function printBook(
  tmpRoot: string,
  unique: string,
  made: { name: string; data: Buffer },
  open: (file: string, drop: () => void) => Promise<Opened>,
): Promise<{ ok: true; file: string } | { ok: false; error: string }> {
  const tmp = await writeTempPrint(tmpRoot, unique, made.name, made.data);
  const p = await open(tmp.file, tmp.drop);
  return p.ok ? { ok: true, file: tmp.file } : p;
}
