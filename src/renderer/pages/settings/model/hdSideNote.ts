// «Κεφαλίδα πάνω δεξιά, ημερομηνία πάνω αριστερά» and the header of «Επικεφαλίδες εγγράφων»: one sentence that says which
// of the two decides where the unit and the date go on a paper (P-046).
// Purpose: `hdSideNote` for the line under the box in Ρυθμίσεις › Υπογραφές.
// Does NOT: change the box or the paper: only «Όπως σήμερα» obeys the box (`presetZones` in core/forms/docHead.ts); the
//   ΗΚΑΙ always has the header on the left (`main/shared/forms/sign.ts`).
// Owner layer: renderer/pages/settings. Why: with another header as the first one, the box did nothing and said nothing.
// Covering test: test/pr33-hd-side-note.test.ts.
import { TODAY, headName, headUseOf } from '../../../../core/forms/docHead';
import type { Settings } from '../../../../core/model/settings';
import type { SigForm } from '../../../../core/forms/sigs';

/**
 * @param st the settings
 * @param form the paper chosen in the card
 * @returns the sentence, or null when the box decides alone
 */
export function hdSideNote(st: Pick<Settings, 'heads' | 'headUse'>, form: SigForm): string | null {
  const def = headUseOf(st, form).def;
  if (def !== TODAY) {
    return (
      'Αυτό το έντυπο βγαίνει με την επικεφαλίδα «' +
      headName(st, def) +
      '». Η θέση της μονάδας και της ημερομηνίας ορίζεται εκεί (Η μονάδα μου › Επικεφαλίδες εγγράφων) και το τσεκ δεν την αλλάζει.'
    );
  }
  return form === 'hkai' ? 'Η ΗΚΑΙ έχει πάντα την κεφαλίδα αριστερά, όποιο κι αν είναι το τσεκ.' : null;
}
