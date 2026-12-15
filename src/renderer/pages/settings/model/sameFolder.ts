// «Να πάνε εκεί και τα άλλα χαρτιά της μέρας;»: which daily papers write to another folder than the one just picked.
// Purpose: `otherPapers` (the question list), `movedForms` (the `forms` setting after a yes) and the words of the answer.
// Does NOT: draw the question (ui/sections/FolderAsk.tsx), save anything or touch the disk.
// Owner layer: renderer/pages/settings. Why: P-172, Michael 15/12: one paper changed folder, so ΦΡΟΥΡΑ and ΗΚΑΙ went to
//   different places; nothing changes without his yes.
// Covering test: test/pr227b-same-folder.test.ts.
import { dirTail } from '../../../../core/lib/folderTail';
import type { FormBinding, FormKind } from '../../../../shared/sources';

/** A daily paper that writes to another folder: its kind, its label and the folder it writes to now. */
export interface PaperNow {
  form: FormKind;
  label: string;
  dir: string;
}

type FormsMap = Partial<Record<FormKind, FormBinding>>;

// a Windows folder has no case and may end with a slash
const same = (a: string, b: string) =>
  a.replace(/[\\/]+$/, '').toLowerCase() === b.replace(/[\\/]+$/, '').toLowerCase();

/**
 * The other daily papers that write to a folder other than `dir`. The monthly duty check is not a daily paper.
 * @param forms the saved `settings.forms`
 * @param list the forms of the card with their labels (`formList`)
 * @param picked the form whose folder was just picked
 * @param dir the folder just picked
 * @param general the folder a form uses when it has none saved (the general output folder)
 */
export function otherPapers(
  forms: FormsMap,
  list: [FormKind, string][],
  picked: FormKind,
  dir: string,
  general: string,
): PaperNow[] {
  return list
    .filter(([f]) => f !== picked && f !== 'check')
    .map(([form, label]) => ({ form, label, dir: forms[form]?.dir || general }))
    .filter((p) => !same(p.dir, dir));
}

/**
 * The `forms` setting with `dir` on the picked form and on every form of `others`; other fields of a binding stay.
 * @returns a new object; `forms` is not changed
 */
export function movedForms(forms: FormsMap, picked: FormKind, others: PaperNow[], dir: string): FormsMap {
  const kinds = [picked, ...others.map((p) => p.form)];
  const moved = Object.fromEntries(kinds.map((f) => [f, { ...(forms[f] || {}), dir }]));
  return { ...forms, ...moved };
}

/** The folder of a row of the question, short («Έγγραφα › Γραφείο Ίλης»). */
export const paperWhere = (p: PaperNow): string => dirTail(p.dir) || p.dir;

/** The toast after a yes: how many papers write to the folder now (the picked one counts). */
export const movedText = (count: number, dir: string): string =>
  'Τα ' + count + ' χαρτιά της μέρας θα βγαίνουν στο ' + (dirTail(dir) || dir);

/** The history text of the one command of a yes. */
export const movedHistory = (count: number, dir: string): string => 'φάκελος για ' + count + ' χαρτιά: ' + dir;
