// Latin letters that look Greek, inside the words of a name.
//
// Purpose: `greekLook` turns the English look-alike letters (A B E Z H I K M N O P T Y X, also lower case) of a name
//   into the Greek ones, but only in a word that has a Greek letter too; `greekLookCount` counts the words it fixed.
// Does NOT: change a word that is all Latin (a real foreign name stays), remove accents or change the case.
// Owner layer: core/lib (no fs, no Electron, no React).
// Why: P-006: «MOΣXOΣ» (Latin M, X) is not «ΜΟΣΧΟΣ»: the list sorts the two apart and a match with another file fails.
//   `normGreek` already does this for search keys; a stored name needs it only where the word is clearly Greek.
// Covering test: test/pr228-latin-names.test.ts.

const LOOK: Record<string, string> = {
  A: 'Α',
  B: 'Β',
  E: 'Ε',
  Z: 'Ζ',
  H: 'Η',
  I: 'Ι',
  K: 'Κ',
  M: 'Μ',
  N: 'Ν',
  O: 'Ο',
  P: 'Ρ',
  T: 'Τ',
  Y: 'Υ',
  X: 'Χ',
  a: 'α',
  b: 'β',
  e: 'ε',
  z: 'ζ',
  h: 'η',
  i: 'ι',
  k: 'κ',
  m: 'μ',
  n: 'ν',
  o: 'ο',
  p: 'ρ',
  t: 'τ',
  y: 'υ',
  x: 'χ',
};
const GREEK = /[Ͱ-Ͽἀ-῿]/;
const LATIN = /[A-Za-z]/;
const WORD = /[^\s\-'’.,/]+/g;

/**
 * The name with the look-alike Latin letters of every Greek word written in Greek.
 * @param s - a surname, a name or a father's name (any case)
 * @returns the fixed text; the same text when no word needs a fix
 * @example greekLook('MOΣXOΣ') // 'ΜΟΣΧΟΣ' (Latin M and X); greekLook('SMITH') stays
 */
export function greekLook(s: string): string {
  return s.replace(WORD, (w) => (GREEK.test(w) && LATIN.test(w) ? w.replace(/[A-Za-z]/g, (c) => LOOK[c] ?? c) : w));
}

/** True when `greekLook` would change the text. */
export const needsGreekLook = (s: string): boolean => greekLook(s) !== s;
