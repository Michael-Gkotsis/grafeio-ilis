// The end of an ΗΚΑΙ warning on a unit's form: what the user does next (PR 2.13, P-114).
//
// Purpose: `withAdvice` adds «Άνοιξε τον χάρτη και απάντησε …» to the warnings that say the map has no cell for a part of
//   the back page; `noCellWarned` tells the export that «Άνοιξε τον χάρτη…» must be offered.
// Does NOT: change what a warning says first, or the paper: only the list of warnings of the result changes.
// Owner layer: core/excel-in (pure).
// Why: «Ο χάρτης δεν έχει κελί για «5. Αιτήσεις»…» ended with no step, and the sergeant did not know the word «χάρτης».
// Covering test: test/pr213-forms-first.test.ts.

/** The start of the warnings of `cellBack.ts` that name a part of the form with no cell. */
const NO_CELL = 'Ο χάρτης δεν έχει κελ';

/** What the user does next. */
export const ADVICE = ' Άνοιξε τον χάρτη και απάντησε πού γράφεται, ή πες ότι δεν μπαίνει σε αυτό το έντυπο.';

const needsAdvice = (w: string): boolean =>
  w.startsWith(NO_CELL) && !w.includes('Άνοιξε τον χάρτη') && !w.includes('Χάρτης…');

/** The warnings with the advice at the end of each «no cell» warning (once). */
export const withAdvice = (warnings: string[]): string[] => warnings.map((w) => (needsAdvice(w) ? w + ADVICE : w));

/** True when a warning says the map has no cell for a part of the back page. */
export const noCellWarned = (warnings: string[]): boolean => warnings.some((w) => w.startsWith(NO_CELL));
