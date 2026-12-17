// What taking a filled form from an office with no app does (L6.3, pure).
//
// Purpose: `planFormTake` (checks the form against the org file, says the new state of the child, the numbers and the Greek line),
//   `formDefaultRange` and `formRangeProblem` (the days of a new form), `formLineWords`.
// Does NOT: read a file, keep the sums file (main/features/org/formTake.ts does) or draw anything.
// Owner layer: core/org (no fs, no Electron, no ExcelJS, no React).
// Why: the rules are tested without a workbook: a form for another office, an office that is not on the list of offices with no
//   app, a form with no numbers (it stays in the shared folder: the clerk may still fill it) and a form with bad rows.
// Covering test: test/levels-noapp.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { ChildOffice, OrgFile } from './types';
import type { OfficeRow } from './sums';
import { FORM_MAX_DAYS, formLayout, type FormMeta, type FormRead } from './xlForm';
import { listWords, type ListRead, type PeopleFile } from './xlList';

const OTHER = 'Το έντυπο είναι για άλλο γραφείο.';
const UNKNOWN = 'Το έντυπο είναι για γραφείο που δεν είναι στη λίστα σου χωρίς εφαρμογή.';
/** The days a new form starts with: the last 7 days, today included. */
export const FORM_DEFAULT_DAYS = 7;

/** The first and last day a new form starts with: the last `FORM_DEFAULT_DAYS` days up to `today`. */
export const formDefaultRange = (today: ISODate): { from: ISODate; until: ISODate } => ({
  from: addDays(today, 1 - FORM_DEFAULT_DAYS),
  until: today,
});

/** The Greek reason a range of days cannot be a form (more than `FORM_MAX_DAYS`, wrong order, not a date), or null. */
export function formRangeProblem(from: ISODate, until: ISODate): string | null {
  const l = formLayout('', from, until);
  return l.ok ? null : l.error;
}

/** How many days a range holds (0 when it is not a good range). */
export const formDayCount = (from: ISODate, until: ISODate): number => {
  const l = formLayout('', from, until);
  return l.ok ? l.rows.length : 0;
};

/** The `FORM_MAX_DAYS` of the form, for the dialog. */
export const FORM_MAX = FORM_MAX_DAYS;

// How many rows the problems stand for: the list ends with «και N ακόμα» when it was cut.
function problemCount(problems: readonly string[]): number {
  const cut = /^και (\d+) ακόμα$/.exec(problems[problems.length - 1] ?? '');
  return cut ? problems.length - 1 + Number(cut[1]) : problems.length;
}

/** « 2 γραμμές δεν μπήκαν: …» (the first 3 problems, then «και N ακόμα»), or '' when every row was good. */
export function problemsWords(problems: readonly string[]): string {
  const n = problemCount(problems);
  if (!n) return '';
  const head = n === 1 ? '1 γραμμή δεν μπήκε' : n + ' γραμμές δεν μπήκαν';
  const shown = problems.slice(0, 3);
  const more = n - shown.length;
  return ' ' + head + ': ' + shown.join(' ') + (more > 0 ? ' και ' + more + ' ακόμα.' : '');
}

/** What the take decided. `child` is the office as it must be saved (the same object when nothing came). */
export type FormPlan =
  | { ok: false; error: string }
  | {
      ok: true;
      status: 'new' | 'old';
      child: ChildOffice;
      days: Record<ISODate, OfficeRow>;
      text: string;
      /** L6.6: the list to keep (only when the form had the list sheet and at least one soldier). */
      people?: PeopleFile;
    };

/**
 * Judges one filled form. The form must be for this office (`meta.to`) and from a child that is marked `noApp`. With no filled day
 * the answer is `old` (the file is not «read»: it may be filled later); else `new` with `last = { at, file, form: true }`.
 * @param at - 'YYYY-MM-DDTHH:MM:SS' of the take
 * @param file - the file name, for `last.file`
 * @param list - L6.6: the soldiers read from the sheet «ΣΤΡΑΤΙΩΤΕΣ» (missing = a numbers-only form: the result is the same as before).
 *   A form with numbers empty but a filled list is a take of the list (`new`); a list with no soldier keeps the old list.
 */
export function planFormTake(
  org: OrgFile,
  meta: FormMeta,
  read: FormRead,
  file: string,
  at: string,
  list?: ListRead,
): FormPlan {
  if (meta.to !== org.self.id) return { ok: false, error: OTHER };
  const child = org.children.find((c) => c.id === meta.office);
  if (!child?.noApp) return { ok: false, error: UNKNOWN };
  const days = read.days;
  const n = Object.keys(days).length;
  const who = child.name + ': ';
  const kept = list && list.rows.length > 0;
  const listText = !list
    ? ''
    : kept
      ? listWords(list.rows.length) + problemsWords(list.problems)
      : list.problems.length
        ? ' Η λίστα δεν μπήκε.' + problemsWords(list.problems)
        : '';
  const people: PeopleFile | undefined = kept
    ? { v: 1, day: meta.until, at, file, rows: list.rows }
    : undefined;
  const listN = people ? people.rows.length : child.last?.list;
  const last = { at, file, form: true as const, ...(listN !== undefined && { list: listN }) };
  if (!n && !people)
    return {
      ok: true,
      status: 'old',
      child,
      days,
      text: who + 'το έντυπο δεν έχει νούμερα ακόμα.' + problemsWords(read.problems) + listText,
    };
  const text = !n
    ? who + 'το έντυπο δεν έχει νούμερα ακόμα.' + problemsWords(read.problems) + listText
    : who +
      'πήρα τα νούμερα ' +
      (n === 1 ? '1 μέρας' : n + ' ημερών') +
      ' από Excel.' +
      problemsWords(read.problems) +
      listText;
  return { ok: true, status: 'new', child: { ...child, last }, days, text, ...(people && { people }) };
}
