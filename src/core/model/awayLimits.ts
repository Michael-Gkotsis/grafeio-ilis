// The saved shape of the limits of the law for the αποσπάσεις, διαθέσεις and absences (Settings.awayLimits).
//
// Purpose: `AwayLimits` (only the numbers that differ from the law).
// Does NOT: hold the numbers of the law or read the value (core/statuses/awayLimits.ts).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the shape lives in the model so settings.ts needs no import from core/statuses.
// @decision Michael 23/12 (ΦΕΚ proposals 12 and 13).
// Covering test: test/away-days.test.ts.

/** Days; a missing field = the number of the law, `null` = no reminder for it. Additive: an older version ignores it. */
export interface AwayLimits {
  /** Απόσπαση of a conscript. */
  aps?: number | null;
  /** Απόσπαση with the decision for 15 more days. */
  apsMore?: number | null;
  /** Διάθεση. */
  dia?: number | null;
  /** Absence. */
  abs?: number | null;
  /** Absence of a new soldier, or right after a leave, a secondment or a move. */
  absNew?: number | null;
}
