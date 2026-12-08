// The copy the app keeps of every form of another unit that has a finished template map (template map, step 4a).
//
// Purpose: `keepCopy` writes the unit's file, as it was when the user pressed «Αποθήκευση και χρήση», into the folder
//   «Πρότυπα εντύπων» with the name `map-<sha1 of the file>.xlsx`; `keptCopy` reads it back.
// Does NOT: write the unit's file, or delete a copy: an undo brings the earlier map back and then the copy is needed
//   again.
// Owner layer: main/shared/forms (architecture).
// Why: when the unit changes its file, the export fills this copy (with its map) until the user sees what changed, and
//   the screen «Χάρτης…» compares the copy with the new file (core/excel-in/cellMapMove.ts). Michael 4/12.
//   Ported from main (#596, src/main/cellMapKeep.ts).
// Covering test: test/cell-map-move.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const sha1 = (data: Buffer) => crypto.createHash('sha1').update(data).digest('hex');

/** The file name of the kept copy of the file with this sha1 (hex). */
export const keptName = (hash: string) => 'map-' + hash + '.xlsx';

/**
 * Writes the copy when it is not there yet. It writes a temporary file first, so half a copy never has the real name.
 * @param dir the folder «Πρότυπα εντύπων» (made when missing)
 * @param hash sha1 of `data`, hex
 */
export async function keepCopy(dir: string, hash: string, data: Buffer): Promise<void> {
  const file = path.join(dir, keptName(hash));
  if (fs.existsSync(file)) return;
  await fs.promises.mkdir(dir, { recursive: true });
  const tmp = file + '.tmp';
  await fs.promises.writeFile(tmp, data);
  await fs.promises.rename(tmp, file);
}

/** The copy, only when it is exactly the file the map was made for (the same sha1); else null. */
export async function keptCopy(dir: string, hash: string): Promise<Buffer | null> {
  try {
    const data = await fs.promises.readFile(path.join(dir, keptName(hash)));
    return sha1(data) === hash ? data : null;
  } catch {
    return null;
  }
}
