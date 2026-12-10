// The rule about the name of the own office.
//
// Purpose: `NAME_FIRST` (the Greek refusal), `MAX_NAME`, `nameProblem` (the reason a name cannot be saved, or null).
// Does NOT: save anything or know the org file (main/features/org does).
// Owner layer: core/org (pure). Why: main refuses and the screen shows the same sentence.
// Covering test: test/levels-name.test.ts.

/** Longest name of an office, in characters (after trimming). */
export const MAX_NAME = 60;
/** Said when something needs the own name and it is empty. */
export const NAME_FIRST = 'Γράψε πρώτα το όνομα του γραφείου σου (Ρυθμίσεις › Μονάδα και έντυπα › Επίπεδο γραφείου).';

/** Why `name` cannot be the name of the own office (Greek), or null. */
export function nameProblem(name: string): string | null {
  const n = name.trim();
  if (!n) return 'Γράψε το όνομα του γραφείου σου.';
  return n.length > MAX_NAME ? `Το όνομα του γραφείου είναι ως ${MAX_NAME} γράμματα.` : null;
}
