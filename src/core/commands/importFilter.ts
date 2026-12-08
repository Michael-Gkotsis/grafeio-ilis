// What the roster window names about a file, and the box «Μόνο όσοι είναι σε δύναμη» (PR 2.3, P-246).
//
// Purpose: `dropNewOut` (the rows of men who are out of the strength in the file and are not in the app: they do not become
//   new persons), `rowGaps` (the men in the strength with no room or no ΑΣΜ, by name) and `rowName`.
// Does NOT: apply an import (planImport / the command `importPeople`), read the file or touch a person of the app.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the second file of a new series brought 121 old men from its sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» as 121 new persons out of the
//   strength. With the box on (the start), they stay out of the app; a man who is in the app is still updated. The window
//   also names the rows it cannot place (no room, no ΑΣΜ) instead of counting them in silence.
// Covering test: test/pr23-linked-excel.test.ts.
import type { ImportRow } from '../model/importRow';
import type { AppState } from '../model/state';
import { matchOutRow } from '../people/matchOut';
import { personKey } from '../people/personKey';

/** «ΛΑΜΠΡΟΣ ΝΙΚΟΛΑΟΣ»: how the window names a row of the file. */
export const rowName = (r: Pick<ImportRow, 'last' | 'first'>): string => (r.last + ' ' + r.first).trim();

const outInFile = (r: ImportRow): boolean => !!r.outRow || r.active === false;

/**
 * Takes out of `rows` every row of a man who is out of the strength in the file and is not in the app (by ΑΣΜ, else
 * name and father; a row of the sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ by rank, surname and name). A man who is in the app stays in: the
 * file can still put him out of the strength.
 * @returns the rows to import and the rows that were left out
 */
export function dropNewOut(s: AppState, rows: ImportRow[]): { rows: ImportRow[]; dropped: ImportRow[] } {
  const byAsm = new Set(s.people.filter((p) => p.asm).map((p) => p.asm));
  const byName = new Set(s.people.map(personKey));
  const known = (r: ImportRow) =>
    r.outRow ? !!matchOutRow(s.people, r) : !!(r.asm && byAsm.has(r.asm)) || byName.has(personKey(r));
  const keep: ImportRow[] = [];
  const dropped: ImportRow[] = [];
  for (const r of rows) (outInFile(r) && !known(r) ? dropped : keep).push(r);
  return { rows: keep, dropped };
}

/** The men in the strength (as the file says) with no room, and with no ΑΣΜ; rows of the sheet ΕΚΤΟΣ ΔΥΝΑΜΗΣ never count. */
export function rowGaps(rows: ImportRow[]): { noRoom: string[]; noAsm: string[] } {
  const live = rows.filter((r) => !outInFile(r));
  return {
    noRoom: live.filter((r) => r.room == null).map(rowName),
    noAsm: live.filter((r) => !r.asm).map(rowName),
  };
}
