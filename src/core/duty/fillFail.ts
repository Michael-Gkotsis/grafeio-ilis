// The safety net of the auto-fills (PR 1.4, Michael's live test M-09: the app closed after «Συμπλήρωσε μόνο από θαλάμους…»).
// Purpose: `guardedFill` runs a fill; an error inside it becomes ONE Greek message, so the command fails, nothing is saved
//   and nothing closes. `fillFailText` makes the same message for the renderer (the month fill runs there).
// Does NOT: catch anything in the rules themselves or hide a Greek message that a command wrote on purpose.
// Owner layer: core/duty (pure). Why: a command that throws comes back as `{ ok: false, error }`, and `error` is shown as it is.
// Covering test: test/fill-rooms-safe.test.ts.

const GREEK = /[Ͱ-Ͽἀ-῿]/;

/**
 * The text for the user when a fill stopped by an error. A message that is already Greek stays; any other (a JS error in
 * English) is replaced, because the user cannot use it.
 * @param e what was thrown
 * @returns Greek text: what happened and that nothing changed
 */
export function fillFailText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  return GREEK.test(m)
    ? m
    : 'Η συμπλήρωση σταμάτησε και δεν άλλαξε τίποτα. Δοκίμασε χωρίς επιλογή θαλάμων ή πες το σε όποιον φροντίζει την εφαρμογή.';
}

/**
 * Runs one fill; throws an `Error` with a Greek message when it fails (the caller of a command turns it into a failed result).
 * @param fill the fill, which does not change the state it reads
 */
export function guardedFill<T>(fill: () => T): T {
  try {
    return fill();
  } catch (e) {
    throw new Error(fillFailText(e));
  }
}
