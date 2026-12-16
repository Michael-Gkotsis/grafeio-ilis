// The words of «Βάλ' το σε έντυπο…» that depend on the data: why some forms are not offered.
//
// Purpose: `skipText(targets)` = the sentence about the forms that cannot take a table, or '' when every form can.
// Does NOT: find the forms (core/reports/anaForm.ts `anaTargets`) or draw.
// Owner layer: renderer/features/ana-to-form. Why: the user must know that a form on his own Excel file is left alone on purpose.
// Covering test: test/analytics-paper-screen.test.ts.
import type { AnaTargets } from '../../../../core/reports/anaForm';

const many = (n: number, one: string, more: string): string => (n === 1 ? one : more);

/** «1 έντυπο πάνω σε δικό σου αρχείο Excel δεν φαίνεται εδώ: η εφαρμογή δεν αλλάζει το αρχείο σου.» */
export function skipText(t: Pick<AnaTargets, 'onFile' | 'other'>): string {
  const file = t.onFile
    ? many(t.onFile, 'Ένα έντυπο πάνω', t.onFile + ' έντυπα πάνω') +
      ' σε δικό σου αρχείο Excel ' +
      (t.onFile === 1 ? 'δεν φαίνεται' : 'δεν φαίνονται') +
      ' εδώ: η εφαρμογή δεν αλλάζει το αρχείο σου.'
    : '';
  const other = t.other
    ? many(t.other, 'Ένα έντυπο', t.other + ' έντυπα') +
      ' ' +
      (t.other === 1 ? 'δεν παίρνει' : 'δεν παίρνουν') +
      ' πίνακα: έχει μόνο αριθμούς ή γράφει φύλλο σε άλλο Excel.'
    : '';
  return [file, other].filter(Boolean).join(' ');
}
