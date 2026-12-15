// An old name under a signature on the user's own Excel (P-187, PR 2.25).
//
// Purpose: `oldSigners` (the person names that stand under a signature title and are not the signer the form writes now),
//   `sigNameKey` (the key of an answer), `oldSigPlan` (which cells go out, how many wait for an answer) and `oldSigWarning`.
// Does NOT: read or write an Excel (main does, `main/reportOldSig.ts`), draw the question or save the answer.
// Owner layer: core/reports (pure). Reuses `otherName` (core/excel-in/cellMapOther.ts): a rank, a specialty and a name that
//   is not a person of the app.
// Why: a form copied from the old commander keeps his name under «Ο ΔΙΟΙΚΗΤΗΣ ΤΗΣ ΥΠΟΜΟΝΑΔΑΣ»; the app wrote the new name
//   3 rows lower, so two commanders signed. The answer is stored by the text of the name (`Report.oldSig`), because the rows
//   move when the table grows.
// Covering test: test/pr225-old-signers.test.ts.
import { upperKey } from '../lib/text';
import { otherName } from '../excel-in/cellMapOther';

/** What the user said about an old name: `empty` = the cell goes out empty («Άδειο κελί»), `keep` = it stays. */
export type OldSigAnswers = Record<string, 'empty' | 'keep'>;

/** A person name under a signature title. `row` and `col` count from 0 in the grid that was given. */
export interface OldSigner {
  row: number;
  col: number;
  text: string;
  /** The key of the answer (`sigNameKey`). */
  key: string;
}

/** The signature titles of a form: the rank words of a signature block. «ΛΟΧΙΑΣ», «ΔΙΟΙΚΗΤΗΣ». A column heading «ΥΠΟΓΡΑΦΗ» is not one (people stand in the rows under it). */
const TITLE = /(^|\s)(ΔΙΟΙΚΗΤΗΣ|ΔΙΟΙΚΩΝ|ΔΚΤΗΣ|ΛΟΧΙΑΣ|ΑΡΧΙΛΟΧΙΑΣ|ΕΠΙΛΟΧΙΑΣ|ΕΠΙΛΑΡΧΟΣ|ΥΠΟΜΟΝΑΡΧΟΣ)(\s|$)/;
/** Rows below a title that still belong to its signature block (the name stands 1 to 5 rows under it). */
const REACH = 5;

/** The key of an answer: the name in capitals, accents dropped, one space between words. */
export const sigNameKey = (text: string): string => upperKey(text).replace(/\s+/g, ' ').trim();

const isTitle = (text: string): boolean =>
  text.length <= 80 && TITLE.test(' ' + sigNameKey(text) + ' ') && !otherName(text);

/** Is `key` the text of a signer the form writes now (the name alone, or inside the text of the cell)? */
const isCurrent = (key: string, current: string[]): boolean =>
  current.some((c) => c.length >= 5 && (key === c || key.includes(c) || c.includes(key)));

/**
 * The old names of a sheet. A cell counts when it holds a person (`otherName`), stands at most 5 rows under a signature
 * title in the same column (before the next title of that column) and is not one of the `current` signers.
 * @param grid the sheet values, `grid[row][col]` from 0 (text cells only matter)
 * @param current the names the form writes now (the signers of the form and of the settings)
 */
export function oldSigners(grid: (unknown[] | undefined)[], current: string[]): OldSigner[] {
  const now = current.map(sigNameKey).filter(Boolean);
  const text = (r: number, c: number): string => {
    const v = grid[r]?.[c];
    return typeof v === 'string' ? v : '';
  };
  return grid.flatMap((row, r) =>
    (row || []).flatMap((_v, c) => {
      if (!isTitle(text(r, c))) return [];
      const found: OldSigner[] = [];
      for (let k = r + 1; k < grid.length && k <= r + REACH; k++) {
        const t = text(k, c).trim();
        if (isTitle(t)) break;
        if (t && otherName(t) && !isCurrent(sigNameKey(t), now))
          found.push({ row: k, col: c, text: t, key: sigNameKey(t) });
      }
      return found;
    }),
  );
}

/** What an export does with the old names it found: the cells that go out, and how many wait for an answer. */
export function oldSigPlan(
  found: OldSigner[],
  answers: OldSigAnswers | undefined,
): { clear: OldSigner[]; waiting: OldSigner[] } {
  return {
    clear: found.filter((x) => answers?.[x.key] === 'empty'),
    waiting: found.filter((x) => !answers?.[x.key]),
  };
}

/** ONE short warning of the export while old names have no answer (PR 2.25; the paper is still made). */
export const oldSigWarning = (n: number): string =>
  n === 1
    ? 'Κάτω από μια υπογραφή υπάρχει ένα παλιό όνομα. Δες το στο έντυπο, στο βήμα «Η σελίδα».'
    : 'Κάτω από υπογραφές υπάρχουν ' + n + ' παλιά ονόματα. Δες τα στο έντυπο, στο βήμα «Η σελίδα».';
