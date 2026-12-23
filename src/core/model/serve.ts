// The months of service a soldier can have and who serves each (ν. 5265/2026, ΦΕΚ Α΄ 3/10.01.2026).
//
// Purpose: `ServeMonths`, `readServe` (the reader of `Person.serve`) and `SERVE_CHOICES` (the list of the screens).
// Does NOT: count days or decide how long a man serves: the clerk chooses (core/leaves/service.ts reads the choice).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the app knew only 8, 9 and 12, and gave 8 to every new man of a border unit; the law gives him 9.
// Law: άρθρο 246 (9 / 8 months: border, Κύπρος, Ειδικές Δυνάμεις, Προεδρική Φρουρά, πρότακτοι, first call of the class),
//   άρθρο 202 (reduced: 9 or 6 months), άρθρο 246 παρ. 3 (3 months: born and living abroad).
// Covering test: test/fek-numbers.test.ts.

/** Months of service. An older version of the app knows only 8, 9 and 12 and reads the others as 12. */
export type ServeMonths = 3 | 6 | 8 | 9 | 12 | 14;

/** One line of the list «Θητεία»: the months and who serves them. */
export interface ServeChoice {
  m: ServeMonths;
  who: string;
}

/** The choices, in the order of the list. */
export const SERVE_CHOICES: readonly ServeChoice[] = [
  { m: 12, who: 'πλήρης' },
  { m: 9, who: 'παραμεθόριος, Ειδικές Δυνάμεις, Κύπρος, πρώτη κλήση ή μειωμένη' },
  { m: 8, who: 'μειωμένη 9 μηνών σε παραμεθόριο' },
  { m: 6, who: 'μειωμένη' },
  { m: 3, who: 'κάτοικος εξωτερικού' },
  { m: 14, who: 'ΔΕΑ' },
];

/** «9 μήνες (παραμεθόριος, …)». */
export const serveLabel = (c: ServeChoice): string => c.m + ' μήνες (' + c.who + ')';

/** The stored months, 12 for a missing or unknown value; never throws. */
export const readServe = (v: unknown): ServeMonths => SERVE_CHOICES.find((c) => c.m === v)?.m ?? 12;
