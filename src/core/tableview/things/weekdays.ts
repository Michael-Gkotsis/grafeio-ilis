// The full names of the weekdays, from the short ones of `dow`.
//
// Purpose: `WEEKDAYS`.
// Does NOT: compute a day.
// Owner layer: core/tableview/things (pure).
// Why: seats, ends and cadre duties write the same words.
// Covering test: test/tableview-things-more.test.ts.
export const WEEKDAYS: Record<string, string> = {
  Κυρ: 'Κυριακή',
  Δευ: 'Δευτέρα',
  Τρί: 'Τρίτη',
  Τετ: 'Τετάρτη',
  Πέμ: 'Πέμπτη',
  Παρ: 'Παρασκευή',
  Σάβ: 'Σάββατο',
};
