// Pure rules of the «Έντυπα: το Excel της μονάδας και ο φάκελος» card: the binding a template dialog saves.
// Purpose: `formBindingOf` and `formSaveText`, shared by `FormDialog` and `useForms`.
// Does NOT: render anything, touch React or call `window.api`.
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6) so the rules are
//   testable without a render.
// Covering test: test/settings-sources-view.test.ts.
import type { FormInfo } from '../../../../shared/api';
import { HK_COLS, HK_RANKS, type FormBinding, type FormKind, type HkaiMap } from '../../../../shared/sources';
import { base } from '../../../widgets/sources-alert';

/**
 * The binding that the template dialog saves.
 * @param form - the form
 * @param i - what the main process found in the template file
 * @param current - the binding stored now (kept for the folder and the month box)
 * @param sheet - the chosen sheet (front page for the ΗΚΑΙ)
 * @param sheet2 - the chosen second sheet (back page, or the sheet of the remaining), ignored for other forms
 * @param map - the ΗΚΑΙ cell map as edited (null for other forms)
 * @returns the binding; for the ΗΚΑΙ `cells` holds only what the sergeant changed against the recognition
 */
export function formBindingOf(
  form: FormKind,
  i: FormInfo,
  current: FormBinding,
  sheet: string,
  sheet2: string,
  map: HkaiMap | null,
): FormBinding {
  const hk = i.hkai;
  const two = form === 'hkai' || form === 'outs';
  const b: FormBinding = { ...current, file: i.custom ? i.file : undefined, sheet, sheet2: two ? sheet2 : undefined };
  if (form === 'hkai' && map && hk) {
    // Keep only what the sergeant changed against the recognition.
    const cells: Partial<HkaiMap> = {};
    const rows: Record<string, number> = {};
    const cols: Record<string, string> = {};
    for (const r of HK_RANKS) if (map.rows[r] !== hk.map.rows[r]) rows[r] = map.rows[r];
    for (const [k] of HK_COLS) if (map.cols[k] !== hk.map.cols[k]) cols[k] = map.cols[k];
    if (map.title !== hk.map.title) cells.title = map.title;
    if (map.date !== hk.map.date) cells.date = map.date;
    if (Object.keys(rows).length) cells.rows = rows;
    if (Object.keys(cols).length) cells.cols = cols;
    b.cells = Object.keys(cells).length ? cells : undefined;
  }
  return b;
}

/**
 * The toast text after a template was saved.
 * @param label - the form's label
 * @param b - the saved binding
 */
export const formSaveText = (label: string, b: FormBinding): string =>
  label + ': ' + (b.file ? base(b.file) : 'το έντυπο της εφαρμογής') + (b.sheet ? ' › ' + b.sheet : '');

/**
 * «Προεπιλογή»: the form of the app again, but the folder choice stays (P-090 b): the folder, and «χωρίς υποφάκελο μήνα»
 * (P-231).
 * @param b - the binding stored now
 * @returns the binding with only `dir` and `monthly`; null when the form has neither (nothing is stored then)
 */
export function defaultBinding(b: FormBinding): FormBinding | null {
  const keep: FormBinding = { ...(b.dir ? { dir: b.dir } : {}), ...(b.monthly === false ? { monthly: false } : {}) };
  return Object.keys(keep).length ? keep : null;
}

/** The text of the toast after «Προεπιλογή». */
export const defaultText = (label: string, kept: boolean): string =>
  label + ': ξανά με το έντυπο της εφαρμογής' + (kept ? ' (ο φάκελος μένει)' : ' και τον φάκελο της εφαρμογής');

/**
 * The binding a picked file gets for a form that has a «Χάρτης…»: the sheets the app found, the folder choice and the
 * month box of now. The ΗΚΑΙ cell changes of the old window stay only for the same file.
 * @param i - what main found in the file
 * @param current - the binding stored now
 */
export function pickedBinding(form: FormKind, i: FormInfo, current: FormBinding): FormBinding {
  const same = !!current.file && current.file === i.file;
  const b = formBindingOf(form, i, current, i.sheet, i.sheet2 || '', null);
  return same ? b : { ...b, cells: undefined };
}

/** The id of a form row of the card «Έντυπα» (FormsCard.tsx), the one place where the folder of a paper is set (P-041). */
export const formRowId = (f: string): string => 'frm-' + f;
