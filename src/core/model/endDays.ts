// The saved shape of the days of warning of «Λήξεις» (Settings.endDays) and the kinds of end.
//
// Purpose: `EndKind` (the kinds of end the page lists) and `EndDays` (how many days before an end it shows, per kind, per
//   item of a kind, and for «Σήμερα»).
// Does NOT: read, clean or apply the numbers (core/ends/endDays.ts does) or know any status.
// Owner layer: core/model (no fs, no Electron, no React).
// Why: PE.1 (Michael 15/12). The shape lives in the model so settings.ts needs no import from core/ends.
// Covering test: test/pe1-end-days.test.ts.

/** A kind of end: soldiers' leaves, medical records, penalties, moves, cadre states, benefit measures, ΕΣΣΟ discharge, exceptions, ΤΑΠ reminders (G1), the exact discharge day (G2), the legal limit of an absence. */
export type EndKind = 'leave' | 'med' | 'pun' | 'move' | 'cadre' | 'measure' | 'esso' | 'skip' | 'tap' | 'discharge' | 'apal' | 'absence' | 'own';

/**
 * The days of warning. Every field is optional (additive: an older version ignores it); a missing one = the default of
 * `DEFAULT_END_DAYS`.
 * - `kinds`: days for a kind; a number 0..365 or `false` = this kind is off.
 * - `items`: a finer number for one item of a kind (the `itemKey` of its name, e.g. «ΣΧΟΛΕΙΟ»); a number 0..365 or `false`.
 * - `today`: how many days from today «Σήμερα» shows ends as jobs (0..7; 0 = none).
 */
export interface EndDays {
  kinds?: Partial<Record<EndKind, number | false>>;
  items?: Partial<Record<EndKind, Record<string, number | false>>>;
  today?: number;
}
