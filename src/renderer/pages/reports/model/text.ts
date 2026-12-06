// Έντυπα: small pure helpers of the screen (texts of the list, ids, where the saved forms and templates are).
// Purpose: `ofUnit`, `uid`, `fileName`, `outText`, `outWords`, `needsAsk`, `nameOf`, `tplsOf`, `repsOf`, `lastTxt`,
//   `editedInExcel`, `kindLbl`.
// Does NOT: hold rules of the forms (core/reports) or touch React.
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts with the same logic.
// Covering test: test/screens-main.test.ts, test/rep-page.test.ts.
import { dm } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import {
  REP_KINDS,
  SPLITS,
  splitOk,
  type RepKind,
  type RepTpl,
  type Report,
  type Row,
} from '../../../../shared/reports';
import { upper } from '../../../../shared/text';
import { UNIT } from '../../../../shared/unit';
import { noPeople } from '../../../../shared/values';

/** «της Ίλης» or «του Λόχου»: the unit with its article, for a sentence. */
export const ofUnit = (): string => (UNIT().nom === 'Λόχος' ? 'του Λόχου' : 'της Ίλης');

/** A new id for a form, a table or a template. */
export const uid = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/** The file name of a path with `\` or `/`. */
export const fileName = (f?: string): string => (f || '').split(/[\\/]/).pop() || '';

const splitText = (r: Report): string =>
  splitOk(r.kind) && r.split && r.split !== 'none'
    ? ', ' + (SPLITS.find((x) => x.value === r.split)?.label.toLowerCase() || '')
    : '';

/** Where a form goes, for the list: «φύλλο ΑΓΓΑΡΕΙΑ στο Δυναμολόγιο». */
export const outText = (r: Report): string =>
  r.out === 'print'
    ? 'εκτύπωση' + splitText(r)
    : r.out !== 'sheet'
      ? 'Excel' + splitText(r)
      : 'φύλλο ' +
        upper(r.target?.sheet || r.name).trim() +
        splitText(r) +
        ' στο ' +
        (r.target?.to === 'file' ? fileName(r.target.file) : 'Δυναμολόγιο') +
        (r.target?.auto ? ', ενημερώνεται μόνο του' : '');

/** Where a form goes, in words for a sentence: «νέο αρχείο Excel», «μόνο εκτύπωση», «φύλλο ΑΓΓΑΡΕΙΑ στο Δυναμολόγιο». */
export const outWords = (r: Report): string =>
  r.out === 'file' ? 'νέο αρχείο ' + outText(r) : r.out === 'print' ? 'μόνο ' + outText(r) : outText(r);

/** Does the form ask something every time it comes out (a random draw of people, or the day)? */
export const needsAsk = (r: Report): boolean => (r.pick.mode === 'random' && !noPeople(r)) || r.day === 'ask';

/** «Επώνυμο Όνομα» of a row. */
export const nameOf = (x: Row): string => [x.last, x.first].filter(Boolean).join(' ');

/** The templates of the user's forms. */
export const tplsOf = (s: AppState): RepTpl[] => s.settings.reportTpls || [];

/** The saved forms. */
export const repsOf = (s: AppState): Report[] => s.settings.reports || [];

/** When a form last came out («2026-10-19 09:12»), for the list: «Σήμερα 09:12», «19/10 09:12» or «Δεν έχει βγει». */
export const lastTxt = (v?: string, today?: string): string => {
  if (!v) return 'Δεν έχει βγει';
  const [d, t] = v.split(' ');
  return (d === today ? 'Σήμερα' : dm(d)) + ' ' + (t || '');
};

/**
 * Was a template the app made changed in Excel (saved after the app wrote it)? From then on its columns are matched
 * like the columns of an uploaded file. The 2 s margin covers the coarse file times of FAT drives.
 */
export const editedInExcel = (t: RepTpl, mtime?: number): boolean =>
  !!t.built && !!mtime && !!t.mtime && Math.abs(mtime - t.mtime) > 2000;

/** The name of a kind of form («Στρατιώτες», «Κενός πίνακας»…). */
export const kindLbl = (k: RepKind): string => REP_KINDS.find((x) => x.id === k)?.label || '';

/** «3 στήλες» / «1 στήλη», and the same for rows. */
export const nStl = (n: number): string => n + (n === 1 ? ' στήλη' : ' στήλες'),
  nGr = (n: number): string => n + (n === 1 ? ' γραμμή' : ' γραμμές');
