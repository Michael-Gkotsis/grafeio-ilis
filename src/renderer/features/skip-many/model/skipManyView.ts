// The texts and the check of the window «Χωρίς υπηρεσία ως…» (PR 2.4, P-251, P-262).
// Purpose: `SKIP_KINDS`, `skipManyMiss` (why «Αποθήκευση» is closed), `skipManyNote`, `skipManyToast`.
// Does NOT: draw anything (ui/SkipManyDialog.tsx) or write the exception (the command `skipMany`).
// Owner layer: renderer/features/skip-many. Why: pure, so a test reads the Greek texts without a screen.
// Covering test: test/pr24-no-duty-until.test.ts.
import { addDays, dm, type ISODate } from '../../../../core/lib/dates';

/** The two choices: only the armed seats, or no duty at all. */
export const SKIP_KINDS = [
  { value: 'armed', label: 'Χωρίς ένοπλη υπηρεσία' },
  { value: 'all', label: 'Χωρίς καμία υπηρεσία' },
] as const;

/** `armed` or `all`. */
export type SkipKind = (typeof SKIP_KINDS)[number]['value'];

/** Why the button is closed, or `''`. */
export function skipManyMiss(to: ISODate, today: ISODate, n: number): string {
  if (!n) return 'Τίκαρε πρώτα στρατιώτες';
  if (!to) return 'Βάλε ως ποια μέρα';
  return to < today ? 'Η μέρα είναι πριν από σήμερα' : '';
}

/**
 * The note under the fields.
 * @param newAvg `rules.newAvg`: with the rule on a man with no duty yet starts from the average the day after (Michael 8/12)
 */
export function skipManyNote(kind: SkipKind, to: ISODate, newAvg: boolean): string {
  const base = 'Κάθε συμπλήρωση, ο μήνας, ο «Επόμενος» και το «Ποιος μπαίνει στη θέση;» το τηρούν.';
  if (kind === 'armed' || !to) return base;
  return newAvg
    ? base + ' Όποιος δεν έχει υπηρεσία ακόμα ξεκινά από τον μέσο όρο από ' + dm(addDays(to, 1)) + '.'
    : base + ' Ο κανόνας «Οι νέοι στη δύναμη ξεκινούν από τον μέσο όρο» είναι κλειστός: μετά ξεκινούν από το 0.';
}

/** The toast after the save. */
export const skipManyToast = (kind: SkipKind, to: ISODate, n: number): string =>
  (kind === 'armed' ? 'Χωρίς ένοπλη υπηρεσία ως ' : 'Χωρίς υπηρεσία ως ') +
  dm(to) +
  ': ' +
  n +
  (n === 1 ? ' στρατιώτης' : ' στρατιώτες') +
  '. Μία αναίρεση τα παίρνει όλα πίσω.';
