// What went wrong with the files of SINGLE offices in one round of the shared folder.
//
// Purpose: `unreadableOf` (a file that does not open, by its name), `unsentOf` (an answer that was due and was not written).
// Does NOT: run a round or keep the result (service.ts, roundLog.ts).
// Owner layer: main (architecture), `features/org`. Why: a broken file of one office must be named on its row, not stop
//   the exchange of the others.
// Covering test: test/exchange-stop.test.ts.
import fs from 'fs';
import path from 'path';
import { answerOf, childById, type OrgFile } from '../../../core/org';
import { ANSWER_EXT, PACK_EXT, fileSafe } from './names';
import { readAnyPack } from './packs';
import { readAnswerBytes } from './receipts';

/**
 * The office below or above whose file (`<its name> προς <mine>…`) is in the folder and does not open at all; null for a file
 * that opens (also one for another office) or whose name says nothing.
 */
export function unreadableOf(file: string, org: OrgFile): string | null {
  const name = path.basename(file);
  const who = [...org.children, ...(org.parent ? [org.parent] : [])].find(
    (o) => o.name && name.startsWith(fileSafe(o.name + ' προς ' + org.self.name + ' ')),
  );
  const lower = name.toLowerCase();
  // only the files of the app: an Excel file of the user may have such a name
  if (!who || !(lower.endsWith(PACK_EXT) || lower.endsWith(ANSWER_EXT))) return null;
  try {
    const bytes = fs.readFileSync(file);
    return (lower.endsWith(ANSWER_EXT) ? readAnswerBytes(bytes) : readAnyPack(bytes).ok) ? null : who.id;
  } catch {
    return who.id;
  }
}

/** The offices of `ids` that should have got an answer and have none among `written`. */
export function unsentOf(
  org: OrgFile,
  ids: readonly string[],
  written: readonly { id: string }[],
): Record<string, string> {
  const due = ids.filter((id) => {
    const c = childById(org, id);
    return !!c && !!answerOf(c) && !written.some((w) => w.id === id);
  });
  return Object.fromEntries(due.map((id) => [id, 'Δεν γράφτηκε η απάντηση στον κοινό φάκελο.']));
}
