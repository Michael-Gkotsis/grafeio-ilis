// The made paper whose NAME changed because the unit changed ΗΚΑΙ ↔ ΗΚΑΛ: the old file goes to «_προηγούμενα».
//
// Purpose: `kindRenamed` tells that two file names differ only in the first word (ΗΚΑΙ / ΗΚΑΛ); `retireFile` moves the
//   old file to the folder of old copies; `retireRenamed` does it for the records of the same paper (same kind, day and
//   folder) when a file with the new name was made, and returns the records that stay.
// Does NOT: write the new file (service.ts, outs.ts) or touch a file the user named in another way.
// Owner layer: main (architecture), `features/exports`.
// Why: @decision Michael 11/12 (PR 2.23, P-216 a): on the day of the change two files of the same paper stayed in the
//   folder, both written by the app; the sergeant could not tell which to send. Additive: `forms.json` keeps its shape.
// Covering test: test/pr223-hkai-screens.test.ts.
import fs from 'fs';
import path from 'path';
import { PREV_DIR } from '../../files';
import type { OutRec } from '../../app/types';

const KIND_WORDS = ['ΗΚΑΙ', 'ΗΚΑΛ', 'ΗΚΑΠ'];

/** True when `oldName` and `newName` are the same name with ΗΚΑΙ and ΗΚΑΛ swapped as the first word. */
export function kindRenamed(oldName: string, newName: string): boolean {
  const [a, ...ra] = oldName.split(' ');
  const [b, ...rb] = newName.split(' ');
  return a !== b && KIND_WORDS.includes(a) && KIND_WORDS.includes(b) && ra.join(' ') === rb.join(' ');
}

const p2 = (n: number) => String(n).padStart(2, '0');

/** Moves `file` into «_προηγούμενα» of its folder as «name @ yyyy-mm-dd hhmmss.ext» (the names `writeAll` makes). */
export function retireFile(file: string, at: Date = new Date()): void {
  const dir = path.dirname(file);
  const ext = path.extname(file);
  const stem = path.basename(file, ext);
  const stamp = `${at.getFullYear()}-${p2(at.getMonth() + 1)}-${p2(at.getDate())} ${p2(at.getHours())}${p2(at.getMinutes())}${p2(at.getSeconds())}`;
  const pdir = path.join(dir, PREV_DIR);
  fs.mkdirSync(pdir, { recursive: true });
  fs.renameSync(file, path.join(pdir, `${stem} @ ${stamp}${ext}`));
}

/**
 * Called when `made` (a record with the new name) was written: every other record of the same kind and day in the same
 * folder whose name is only the old word is retired (file moved, record dropped).
 * @returns the records that stay
 */
export function retireRenamed(all: OutRec[], made: Pick<OutRec, 'file' | 'kind' | 'date'>): OutRec[] {
  return all.filter((x) => {
    const same =
      x.file !== made.file &&
      x.kind === made.kind &&
      x.date === made.date &&
      path.dirname(x.file) === path.dirname(made.file) &&
      kindRenamed(path.basename(x.file), path.basename(made.file));
    if (!same) return true;
    try {
      if (fs.existsSync(x.file)) retireFile(x.file);
    } catch {
      return true; // locked or open in Excel: the record stays, nothing is lost
    }
    return false;
  });
}

/**
 * A made paper that is written under a new name (nothing happens when the name is only the same): its old file goes to «_προηγούμενα» and the record follows the new
 * name. The print of the old file is forgotten (the paper on the desk is the old file).
 */
export function followRename(o: OutRec, newName: string): void {
  if (!kindRenamed(path.basename(o.file), newName)) return;
  // a file the user already moved or deleted has nothing to retire; the record still follows the new name
  if (fs.existsSync(o.file)) retireFile(o.file);
  o.file = path.join(path.dirname(o.file), newName);
  o.printedAt = o.printedDay = o.printedHash = o.printedSeats = undefined;
}
