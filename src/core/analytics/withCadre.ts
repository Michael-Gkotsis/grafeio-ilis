// The two words that tell a number counts cadre too (H1, Michael 17/12).
// Purpose: `WITH_CADRE` is added to the names of the ΗΚΑΙ numbers (Δύναμη, Κωλυόμενοι, Απόντες, Διαθέσιμοι) wherever the
//   app shows them next to the «Σήμερα» numbers, which count soldiers only.
// Does NOT: count anything or name a number.
// Owner layer: core/analytics (no imports, so a screen can read it without the catalogue).
// Covering test: test/gap-today-words.test.ts.

/** « (με στελέχη)»: the ΗΚΑΙ counts the cadre; the boxes of «Σήμερα» count soldiers only. */
export const WITH_CADRE = ' (με στελέχη)';
