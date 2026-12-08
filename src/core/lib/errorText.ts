// A caught error as a Greek sentence plus the technical text.
//
// Purpose: `plainError` splits an error text into what the user reads («say», Greek) and what only helps a helper
//   («detail», shown under «Λεπτομέρειες»).
// Does NOT: translate or guess the cause; a text that already has Greek letters is the app's own sentence and stays.
// Owner layer: core/lib (pure). Why: an English text such as «Cannot read properties of undefined» must never be the
//   first line the user sees (P-243, P-266).
// Covering test: test/pr11-esso-start-leaveback.test.ts.

/** What shows when the text of an error has no Greek in it. */
export const GENERIC_ERROR = 'Κάτι πήγε στραβά και δεν ολοκληρώθηκε. Δοκίμασε ξανά· αν ξαναγίνει, δες τη «Βοήθεια».';

/** True when the text has at least one Greek letter. */
const hasGreek = (t: string) => /[\u0370-\u03FF\u1F00-\u1FFF]/.test(t);

/**
 * @param raw the message of a thrown value or of a failed result
 * @returns `say` = the Greek sentence (the text itself when it has Greek), `detail` = the technical text, or '' when
 *   the text was already Greek
 */
export function plainError(raw: string | undefined): { say: string; detail: string } {
  const t = (raw || '').trim();
  if (!t || hasGreek(t)) return { say: t, detail: '' };
  return { say: GENERIC_ERROR, detail: t };
}
