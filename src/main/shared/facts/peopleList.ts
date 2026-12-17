// The kept list of soldiers of an office with no app: `data/orgs/<id>/people.json` (L6.6).
//
// Purpose: `peopleFile`, `readPeopleList`, `writePeopleList`.
// Does NOT: read the sheet (main/features/org/formTake.ts), build a state (`listState` in core/org) or send the list up the tree.
// Owner layer: main (architecture), `shared/facts`. Read by `clashesOf` inside the worker and by «Δυναμολόγιο ανά λόχο»; written by the take.
// Why: an office with no app has no copy; the list the clerk wrote in the Excel form is its only soldiers. Same rules as `sums.ts`:
//   a few KB (at most 400 rows), `writeDurable` (tmp, then rename), a bad file reads as none.
// Covering test: test/levels-noapp-list.test.ts.
import fs from 'fs';
import path from 'path';
import { readPeopleFile, type PeopleFile } from '../../../core/org';
import { writeDurable } from '../../files';

const GOOD_ID = /^[\w-]{1,64}$/;

/** The list file of office `id`, or null when the id is not a plain folder name. */
export const peopleFile = (dataDir: string, id: string): string | null =>
  GOOD_ID.test(id) ? path.join(dataDir, 'orgs', id, 'people.json') : null;

/** The kept list of office `id`; null when missing, unreadable or of another version. Never throws. */
export function readPeopleList(dataDir: string, id: string): PeopleFile | null {
  try {
    const file = peopleFile(dataDir, id);
    return file && fs.existsSync(file) ? readPeopleFile(JSON.parse(fs.readFileSync(file, 'utf8'))) : null;
  } catch {
    return null;
  }
}

/** Writes the list of office `id` (the folder is made when missing). Throws when the disk refuses. */
export function writePeopleList(dataDir: string, id: string, list: PeopleFile): void {
  const file = peopleFile(dataDir, id);
  if (!file) throw new Error('Το γραφείο δεν έχει σωστό αναγνωριστικό.');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeDurable(file, JSON.stringify(list));
}
