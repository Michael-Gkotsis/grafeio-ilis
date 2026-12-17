// The kept sums of an office with no app: `data/orgs/<id>/sums.json` (L6.3).
//
// Purpose: `sumsFile`, `readSumsFile`, `writeSumsFile`, `sumsRow` (the numbers of one day).
// Does NOT: read a form (main/features/org/formTake.ts), merge days (`takeSums` in core/org/xlForm.ts) or open any database.
// Owner layer: main (architecture), `shared/facts`. Read by `officeRowsOf` inside the worker, written by the take in the window thread.
// Why: an office with no app has no copy; the days a clerk wrote in the Excel form are its only numbers. The file is a few KB
//   (at most 400 days), written with `writeDurable` (tmp, then rename); a bad file reads as none.
// Covering test: test/levels-noapp.test.ts.
import fs from 'fs';
import path from 'path';
import { readSums, type OfficeRow, type SumsFile } from '../../../core/org';
import type { ISODate } from '../../../shared/dates';
import { writeDurable } from '../../files';

const GOOD_ID = /^[\w-]{1,64}$/;

/** The sums file of office `id`, or null when the id is not a plain folder name. */
export const sumsFile = (dataDir: string, id: string): string | null =>
  GOOD_ID.test(id) ? path.join(dataDir, 'orgs', id, 'sums.json') : null;

/** The kept sums of office `id`; null when missing, unreadable or of another version. Never throws. */
export function readSumsFile(dataDir: string, id: string): SumsFile | null {
  try {
    const file = sumsFile(dataDir, id);
    return file && fs.existsSync(file) ? readSums(JSON.parse(fs.readFileSync(file, 'utf8'))) : null;
  } catch {
    return null;
  }
}

/** Writes the sums of office `id` (the folder is made when missing). Throws when the disk refuses. */
export function writeSumsFile(dataDir: string, id: string, sums: SumsFile): void {
  const file = sumsFile(dataDir, id);
  if (!file) throw new Error('Το γραφείο δεν έχει σωστό αναγνωριστικό.');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeDurable(file, JSON.stringify(sums));
}

/** The numbers of `date` of office `id`, or null when that day was never written. */
export const sumsRow = (dataDir: string, id: string, date: ISODate): OfficeRow | null =>
  readSumsFile(dataDir, id)?.days[date] ?? null;
