// The ranks of the 2027 change: the permanent NCOs' «Β΄ / Α΄ Τάξης» and the ranks by selection.
//
// Purpose: the data of the new cadre ranks (`NEW_RANKS`, `NEW_CADRE_RANKS`), their place inside a step (`sub`), the one
//   mark form of a rank key (`oneMark`), the full words of a class rank (`shortRank`), the rank without its class
//   (`dropRankClass`) and the spellings the Excel readers know (`rankAliases`).
// Does NOT: know the user's lists, the ΗΚΑΙ rows or the screen groups (rankGroups.ts). Imports nothing.
// Owner layer: core/people (no fs, no Electron, no React).
// Why: ranks.ts imports this file, so it must not import ranks.ts.
// Covering test: test/ranks-2027.test.ts.

/** The five steps that have a new rank, lowest first: the name of the rank as it was before. */
const STEPS = ['ΔΝΕΑΣ', 'ΛΧΙΑΣ', 'ΕΠΛΧΙΑΣ', 'ΑΛΧΙΑΣ', 'ΑΝΘΣΤΗΣ'];
/** The ranks as they were before 2027, lowest first: the ones the window «Νέοι βαθμοί 2027» asks about. */
export const OLD_STEP_RANKS: readonly string[] = STEPS;
/** The full word of each step, as papers write it («Επιλοχίας Α΄ Τάξης»). */
const FULL = ['ΔΕΚΑΝΕΑΣ', 'ΛΟΧΙΑΣ', 'ΕΠΙΛΟΧΙΑΣ', 'ΑΡΧΙΛΟΧΙΑΣ', 'ΑΝΘΥΠΑΣΠΙΣΤΗΣ'];
/** The ranks by selection, lowest first inside their step. */
const SELECTION: [string, string][] = [
  ['ΛΧΙΑΣ', 'ΒΟΗΘ. ΕΠΙΤ.'],
  ['ΕΠΛΧΙΑΣ', 'ΑΝ. ΥΠΟΜ.'],
  ['ΕΠΛΧΙΑΣ', 'ΒΟΗΘ. ΕΠΙΤ.'],
  ['ΕΠΛΧΙΑΣ', 'ΔΚΣΗΣ Γ΄'],
  ['ΕΠΛΧΙΑΣ', 'ΔΚΣΗΣ Β΄'],
  ['ΕΠΛΧΙΑΣ', 'ΔΚΣΗΣ Α΄'],
  ['ΑΛΧΙΑΣ', 'ΜΟΝΑΔΑΣ'],
  ['ΑΝΘΣΤΗΣ', 'ΔΚΣΗΣ ΣΧΗΜ.'],
  ['ΑΝΘΣΤΗΣ', 'ΔΚΣΗΣ ΜΕΙΖ.'],
  ['ΑΝΘΣΤΗΣ', 'ΔΚΣΗΣ ΓΕ'],
  ['ΑΝΘΣΤΗΣ', 'ΓΕΕΘΑ'],
];

/** One new rank: its name, the step it belongs to and its place in the step (the old rank is 0; higher = higher). */
export interface NewRank {
  name: string;
  step: string;
  sub: number;
  selection: boolean;
}

const classRanks: NewRank[] = STEPS.flatMap((step) =>
  ['Β΄', 'Α΄'].map((cls, i) => ({ name: step + ' ' + cls, step, sub: i + 1, selection: false })),
);
const selectionRanks: NewRank[] = SELECTION.map(([step, tail], i) => ({
  name: step + ' ' + tail,
  step,
  sub: 3 + i - SELECTION.findIndex((x) => x[0] === step),
  selection: true,
}));
/** Every new rank: the ten class ranks first, then the ranks by selection. */
export const NEW_RANKS: readonly NewRank[] = [...classRanks, ...selectionRanks];
/** Their names, in the order they join `CADRE_RANKS` (the class ranks first: the Excel dropdown is cut from the end). */
export const NEW_CADRE_RANKS: readonly string[] = NEW_RANKS.map((r) => r.name);

// why: only rank names are touched, so no key stored for another thing (a note, an own status) changes
const RANK_WORD = /ΧΙΑΣ|ΝΕΑΣ|ΣΤΗΣ/;
const CLASS_MARK = /(^|[ (])([Α-Δ])[΄'’‘´ʹ`](?=[ )]|$)/g;
/**
 * The marks after the class letter of a rank key (΄ ' ’ ‘ ´ ʹ `) become the one «΄» (U+0384), so «ΑΝΘΣΤΗΣ Α'» and
 * «ΑΝΘΣΤΗΣ Α΄» are the same. The key is already in capitals. A text that is not a rank is returned as it is.
 */
export const oneMark = (key: string): string => (RANK_WORD.test(key) ? key.replace(CLASS_MARK, '$1$2΄') : key);

const FULL_CLASS = new RegExp('^(' + FULL.join('|') + ') ([ΑΒ])΄? ΤΑΞΗΣ$');
/**
 * «ΑΡΧΙΛΟΧΙΑΣ Α΄ ΤΑΞΗΣ» → «ΑΛΧΙΑΣ Α΄». `key` is a rank in the form of `itemKey`; null when it is not the full words
 * of a class rank.
 */
export function shortRank(key: string): string | null {
  const m = FULL_CLASS.exec(key);
  return m ? STEPS[FULL.indexOf(m[1])] + ' ' + m[2] + '΄' : null;
}

const AFTER_STEP = new RegExp(
  '^(' +
    STEPS.join('|') +
    ") (?:[ΑΒ][΄'’]|ΒΟΗΘ\\. ?ΕΠΙΤ\\.|ΑΝ\\. ?ΥΠΟΜ\\.|ΔΚΣΗΣ (?:[ΑΒΓ][΄'’]|ΣΧΗΜ\\.|ΜΕΙΖ\\.|ΓΕ)|ΜΟΝΑΔΑΣ|ΓΕΕΘΑ)(?=[ (])",
);
/** A line that starts with a new rank, without the words after the step: «ΛΧΙΑΣ Α΄ (ΤΘ) …» → «ΛΧΙΑΣ (ΤΘ) …». */
export const dropRankClass = (text: string): string => text.replace(AFTER_STEP, '$1');

/** The spellings of the new ranks of one step for the Excel readers: short names and «… Α΄ Τάξης». */
export function rankAliases(step: string): string[] {
  const full = FULL[STEPS.indexOf(step)];
  return [...NEW_RANKS.filter((r) => r.step === step).map((r) => r.name), full + ' Α΄ Τάξης', full + ' Β΄ Τάξης'];
}
