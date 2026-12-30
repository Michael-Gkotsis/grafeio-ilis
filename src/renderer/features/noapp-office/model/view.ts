// The words and checks of an office with no app (L6.3, screen side).
//
// Purpose: `NOAPP_INTRO`, `NOAPP_MARK`, `addProblem` (why the name cannot be added), `rangeProblem` and `rangeLine` (the days of a form),
//   `cameWords` (the cell «Ήρθε τελευταίο» of such an office), `madeText` (the toast after the form was saved).
// Does NOT: call the api, read the clock or draw anything.
// Owner layer: renderer/features/noapp-office. Why: every word and rule has a test without a render.
// Covering test: test/levels-noapp-ui.test.ts.
import { dm, type ISODate } from '../../../../core/lib/dates';
import { formDayCount, FORM_MAX, formRangeProblem, nameProblem, type OrgFile } from '../../../../core/org';

/** The sentence of the dialog «+ Γραφείο χωρίς εφαρμογή». */
export const NOAPP_INTRO =
  'Για ένα γραφείο που δουλεύει ακόμα μόνο σε Excel. Του στέλνεις ένα έντυπο Excel, γράφει τα νούμερα κάθε μέρας και σου το στέλνει πίσω.';

/** The small mark in the row of such an office. */
export const NOAPP_MARK = 'χωρίς εφαρμογή';

/** Why `name` cannot be a new office with no app (Greek), or null. Main checks the same things. */
export function addProblem(org: OrgFile, name: string): string | null {
  const bad = nameProblem(name);
  if (bad) return bad;
  const key = name.trim().toLocaleUpperCase('el');
  return org.children.some((c) => c.name.trim().toLocaleUpperCase('el') === key)
    ? 'Υπάρχει ήδη γραφείο με αυτό το όνομα.'
    : null;
}

/** Why the days `from`…`until` cannot be a form (Greek), or null. */
export const rangeProblem = (from: ISODate, until: ISODate): string | null => formRangeProblem(from, until);

/** «7 μέρες» / «1 μέρα» for a good range, else a line that says the most (`FORM_MAX`) days. */
export function rangeLine(from: ISODate, until: ISODate): string {
  const n = formDayCount(from, until);
  if (!n) return 'Το έντυπο έχει το πολύ ' + FORM_MAX + ' μέρες.';
  return n === 1 ? '1 μέρα' : n + ' μέρες';
}

/** «από Excel 09/12 10:05» for the cell «Ήρθε τελευταίο»; `at` = 'YYYY-MM-DDTHH:MM:SS'. L6.6: `list` = the soldiers of the kept list: «… · λίστα 52». */
export const cameWords = (at: string, list?: number): string =>
  'από Excel ' + dm(at.slice(0, 10)) + ' ' + at.slice(11, 16) + (list ? ' · λίστα ' + list : '');

/** The two things the Excel form can hold (L6.6). */
export type FormWhat = 'num' | 'list';

/** The choices of «Τι γράφει το Excel», each with the sentence under it. */
export const FORM_WHAT: readonly { value: FormWhat; label: string; help: string }[] = [
  { value: 'num', label: 'Μόνο νούμερα', help: 'Το γραφείο γράφει μόνο τα νούμερα κάθε μέρας.' },
  {
    value: 'list',
    label: 'Νούμερα και λίστα στρατιωτών',
    help: 'Γράφει και μια λίστα: ΑΣΜ, βαθμός, όνομα, κατάσταση. Έτσι ελέγχεις το ΑΣΜ και βγάζεις «Δυναμολόγιο ανά λόχο».',
  },
];

/** The sentence under a choice; `acc` = one office below, as in the button «Δυναμολόγιο ανά …». */
export const formHelp = (what: FormWhat, acc = 'λόχο'): string =>
  (FORM_WHAT.find((w) => w.value === what)?.help ?? '').replace('ανά λόχο', 'ανά ' + acc);

/** The toast after the form was saved: the file name only (the folder opens by itself). */
export const madeText = (file: string): string => 'Το έντυπο γράφτηκε: ' + (file.split(/[\\/]/).pop() ?? file);
