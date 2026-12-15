// Writes one made paper to its folder, or to a temp file when only a print is wanted and the folder is not there.
//
// Purpose: `writePaper` = «the same content as on the disk: nothing is written» (P-068) + `writeAll`, and the two answers
//   to a missing folder (P-173): a print uses a temp file that goes when the print window closes; anything else stops with
//   `DirWriteError`, which the export turns into «Ξαναδοκίμασε» / «Γράψε σε άλλο φάκελο…».
// Does NOT: remember the file (`rememberOut`), open Excel or the print window, or save a folder choice.
// Owner layer: main (architecture), `features/exports`. Why: `exportFile` in service.ts had no room for more lines (rule 6).
// Covering test: test/pr227-paper-write.test.ts.
import os from 'os';
import path from 'path';
import { randomBytes } from 'crypto';
import { writeAll } from '../../files';
import { writeTempPrint } from '../reports/printOnly';
import { DirWriteError, dirErrorOf, tempPrintWarn } from './dirProblem';
import { sameOnDisk } from './outs';

/** The file that holds the paper; `drop` and `warn` only for a temp file made for a print. */
export interface PaperOut {
  out: string;
  drop?: () => void;
  warn?: string;
}

/**
 * @param dir the folder of the paper
 * @param name the file name
 * @param data the bytes
 * @param hash the zip hash of `data`: the same as the file on disk = nothing is written
 * @param print true when the paper is only wanted for the print window
 * @param tmpRoot the temp folder (a parameter for the test)
 * @throws DirWriteError when the folder is not there and the paper is not a print; other errors as `writeAll` throws them
 */
export async function writePaper(
  dir: string,
  name: string,
  data: Buffer,
  hash: string,
  print: boolean,
  tmpRoot: string = os.tmpdir(),
): Promise<PaperOut> {
  try {
    const target = path.join(dir, name);
    return { out: (await sameOnDisk(target, hash)) ? target : (await writeAll([{ dir, name, data }]))[0] };
  } catch (e) {
    const d = dirErrorOf(e, dir);
    if (!d) throw e;
    if (!print) throw new DirWriteError(d.error, d.dirStop);
    const t = await writeTempPrint(tmpRoot, randomBytes(6).toString('hex'), name, data);
    return { out: t.file, drop: t.drop, warn: tempPrintWarn(dir, d.dirStop.usb) };
  }
}
