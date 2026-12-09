// The Greek name of a form kind for the words of an audit line and a toast.
// Purpose: `formWord` (PR 2.7, P-077 a): «Αναιρέθηκε: Ρυθμίσεις: έντυπο froura: …» showed the code word of the form.
// Does NOT: name the own duty forms (phases); it names the kind, as the card «Έντυπα» does.
// Owner layer: core/model. Why: pure text, used by main and read by a test.
// Covering test: test/pr27-leave-guard.test.ts.
import type { FormKind } from './bindings';

const WORDS: Record<FormKind, string> = {
  froura: 'ΦΡΟΥΡΑ ΣΒΕΝ',
  frouraSpen: 'ΦΡΟΥΡΑ',
  hkai: 'ΗΚΑΙ',
  outs: 'Εξοδούχοι',
  check: 'Έλεγχος υπηρεσιών',
};

/** The name of a form kind as the user reads it; never the code word. */
export const formWord = (f: FormKind): string => WORDS[f];
