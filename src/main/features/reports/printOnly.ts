// «Μόνο εκτύπωση» of a form of Έντυπα: the file lives in a temp folder only while the print window is open.
//
// Purpose: `isPrintOnly` (does this run leave no file) and `writeTempPrint` (write the bytes in a private temp
//   folder, give the path and the function that removes the folder).
// Does NOT: open the print window (`features/print`), write into the papers folder or the «_προηγούμενα» copies.
// Owner layer: main (architecture), `features/reports`.
// Why: the paper can hold ΑΜΚΑ, ΑΦΜ and IBAN; the old export left it in the papers folder (P-161, PR 2.25).
// Covering test: test/pr225-print-only.test.ts.
import fs from 'fs';
import path from 'path';
import type { Report } from '../../../shared/reports';

/** True when the run prints a form whose place is «Μόνο εκτύπωση» (`out: 'print'`): no file stays on the disk. */
export const isPrintOnly = (r: Pick<Report, 'out'>, print: boolean): boolean => print && r.out === 'print';

/**
 * Writes `data` as `<tmpRoot>/<unique>/<name>` (same file name as always, so the saved print choices of the form
 * match).
 * @param unique a name that no other run uses (a random id)
 * @returns the file and `drop`, which removes the file and its folder; `drop` never throws and may be called twice
 */
export async function writeTempPrint(
  tmpRoot: string,
  unique: string,
  name: string,
  data: Buffer,
): Promise<{ file: string; drop: () => void }> {
  const dir = path.join(tmpRoot, 'grafeio-rep-' + unique);
  await fs.promises.mkdir(dir, { recursive: true });
  const file = path.join(dir, name);
  await fs.promises.writeFile(file, data);
  return { file, drop: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
