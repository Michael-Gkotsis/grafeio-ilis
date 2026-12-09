// The words and rules of the card «Επίπεδο γραφείου» (Ρυθμίσεις › Μονάδα και έντυπα).
//
// Purpose: `LEVEL_CHOICES` (the three large choices), `levelRefusal` (why a level cannot be chosen), `belowLevel`
//   (the level of an office made under this one), `belowTitle`, `aboveText`, `inviteMissing`.
// Does NOT: call the api or draw anything (ui/sections/OfficeLevelCard.tsx does).
// Owner layer: renderer/pages/settings. Why: the rules are testable without a render. This is NOT the «Λειτουργία»
//   (Μονάδα / Κέντρο εκπαίδευσης) of `settings.mode`; that setting stays as it is.
// Covering test: test/levels-screens.test.ts.
import type { OrgFile, OrgLevel } from '../../../../core/org';

/** The three choices: the level, its title and one line of help. */
export const LEVEL_CHOICES: { level: OrgLevel; title: string; help: string }[] = [
  { level: 'company', title: 'Λόχος / Ίλη', help: 'Όπως σήμερα' },
  { level: 'unit', title: 'Μονάδα', help: 'Έχει λόχους / ίλες από κάτω' },
  { level: 'brigade', title: 'Ταξιαρχία', help: 'Έχει μονάδες από κάτω' },
];

/** The level one step below, or null for a company (nothing below it). */
export const belowLevel = (level: OrgLevel): OrgLevel | null =>
  level === 'brigade' ? 'unit' : level === 'unit' ? 'company' : null;

/**
 * The Greek reason this office cannot change to `to`, or null when it can. An office with offices below cannot become
 * «Λόχος / Ίλη»: they would disappear from the screens.
 */
export function levelRefusal(org: OrgFile, to: OrgLevel): string | null {
  if (to === 'company' && org.children.length > 0) {
    const n = org.children.length;
    return (
      'Έχεις ' +
      (n === 1 ? '1 γραφείο' : n + ' γραφεία') +
      ' από κάτω. Αν γίνεις Λόχος / Ίλη, δεν θα φαίνονται πια. Βγάλ’ τα πρώτα από τη λίστα ή άφησε το επίπεδο όπως είναι.'
    );
  }
  return null;
}

/** «Κάτω από εσένα (2)». */
export const belowTitle = (org: OrgFile): string => 'Κάτω από εσένα (' + org.children.length + ')';

/** The line of the card «Πάνω από εσένα»: the name of the parent, or «Κανένα». */
export const aboveText = (org: OrgFile): string => org.parent?.name || (org.parent ? 'Γραφείο χωρίς όνομα' : 'Κανένα');

/** What the dialog «Φτιάξε πρόσκληση…» says about the level of the new office. */
export const inviteHelp = (level: OrgLevel): string =>
  level === 'brigade' ? 'Θα είναι Μονάδα, κάτω από εσένα.' : 'Θα είναι Λόχος / Ίλη, κάτω από εσένα.';

/** The days of «Υπενθύμιση ανταλλαγής μετά από»: a whole number 1 to 30, else null. */
export const remindOf = (text: string): number | null => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= 30 ? n : null;
};
