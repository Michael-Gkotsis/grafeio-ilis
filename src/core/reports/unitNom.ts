// The unit name in the nominative: «4ης ΙΛΗΣ» → «4η ΙΛΗ» (cell «Όνομα μονάδας (π.χ. 4η ΙΛΗ)» of a form).
//
// Purpose: `unitNominative`.
// Does NOT: know the unit kind or change the saved `settings.unitName` (the genitive stays the app's own form).
// Owner layer: core/reports (pure).
// Why: a paper that says «ΥΠΟΜΟΝΑΔΑ:» wants «4η ΙΛΗ», the app wrote only «4ης ΙΛΗΣ» (P-190 a, PR 2.25).
// Covering test: test/pr225-print-only.test.ts.

// a number stuck to the ending of the ordinal: «4ης» → «4η», «1ου» → «1ος»
const ORD = /^(\d+)(ης|ου)$/i;

// the ending of one word: ΗΣ → Η (ΙΛΗΣ), ΑΣ → Α (ΕΠΙΛΑΡΧΙΑΣ), ΟΥ → ΟΣ (ΛΟΧΟΥ). Short words stay (ΤΗΣ, ΤΟΥ, ΑΣ).
const END: [RegExp, string][] = [
  [/(?<=.{2})ης$/i, 'η'],
  [/(?<=.{3})ας$/i, 'α'],
  [/(?<=.{2})ου$/i, 'ος'],
];

const wordNom = (w: string): string => {
  const o = ORD.exec(w);
  if (o) return o[1] + (o[2].toLowerCase() === 'ης' ? 'η' : 'ος');
  const e = END.find(([re]) => re.test(w));
  if (!e) return w;
  const small = e[1];
  // the new ending takes the case of the letters it replaces («ΙΛΗΣ» → «ΙΛΗ», «Ίλης» → «Ίλη»)
  const upper = w === w.toUpperCase();
  return w.replace(e[0], upper ? small.toUpperCase() : small);
};

/**
 * The nominative of a unit name written in the genitive.
 * @param name e.g. «4ης ΙΛΗΣ», «2ου ΛΟΧΟΥ»; an empty or unknown name comes back as it is
 * @returns «4η ΙΛΗ», «2ος ΛΟΧΟΣ»; the ordinal ending stays lowercase (rule 2)
 */
export const unitNominative = (name: string): string => name.replace(/\S+/g, wordNom);
