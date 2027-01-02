// What is missing in a code window.
//
// Purpose: `codeProblem` says the first thing the user still has to write.
// Does NOT: keep or check a code against the file (main does).
// Owner layer: renderer/widgets/camp. Why: the limits of main (main/features/camp/seal.ts), said before the send.
// Covering test: test/camp-draw.test.ts.

/** The shortest and the longest code, as main takes them. */
export const CODE_MIN = 6;
export const CODE_MAX = 100;

/** The fields of a code window; `old` only where the old code is asked. */
export interface CodeValues {
  old?: string;
  next: string;
  again: string;
}

const count = (code: string): number => code.normalize('NFC').length;

/** The text next to the button; '' when nothing is missing. */
export function codeProblem({ old, next, again }: CodeValues): string {
  if (old === '') return 'Λείπει: ο παλιός κωδικός';
  if (count(next) < CODE_MIN) return `Λείπει: κωδικός με ${CODE_MIN} χαρακτήρες και πάνω`;
  if (count(next) > CODE_MAX) return `Ως ${CODE_MAX} χαρακτήρες.`;
  if (!again) return 'Λείπει: ξανά ο κωδικός';
  return again === next ? '' : 'Οι δύο κωδικοί δεν είναι ίδιοι.';
}
