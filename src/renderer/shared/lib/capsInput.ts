// «Γράφε μόνο κεφαλαία» (PE.4): the pure rule for the text typed in a data field.
// Purpose: `capsOn` reads the setting, `capsText` gives the text that goes into the field (capitals when the switch is on).
// Does NOT: touch the DOM, the caret or the store (useCapsInput.ts does) and does NOT cover notes, search, codes or numbers
//   (a form opts in field by field).
// Owner layer: renderer/shared/lib. Why: `Settings.capsOnly` is an OPTIONAL field of the saved settings (additive, missing = off);
//   the letters follow rule 2 (`upper`: no accents, an ordinal keeps its lower case ending, «2ης ΔΙΜΟΙΡΙΑΣ»).
// Covering test: test/pe4-caps.test.ts.
import { upper } from '../../../core/lib/text';

/** True only when the office saved the switch ON; a missing or damaged value is off. */
export const capsOn = (settings: { capsOnly?: unknown } | null | undefined): boolean => settings?.capsOnly === true;

/** The typed text as it goes into the field: `upper` when `on`, else exactly as typed. */
export const capsText = (on: boolean, value: string): string => (on ? upper(value) : value);

/** The words of the row in Ρυθμίσεις › Εμφάνιση. */
export const CAPS_ROW = {
  title: 'Γράφε μόνο κεφαλαία',
  help: 'Ό,τι γράφεις στις φόρμες γίνεται κεφαλαία. Οι σημειώσεις μένουν όπως τις γράφεις.',
} as const;
