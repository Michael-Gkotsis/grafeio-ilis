// The ΗΚΑΙ file made from a user's own «ΗΚΑΙ» Έντυπο, instead of the app's form (PC.6d3).
//
// Purpose: `produceHkOwn` fills the Έντυπο (`Report.hk`) for the day with the signatures and the header of the ΗΚΑΙ, and, with
//   `hk.back === 'app'` and a unit that has the app's form, appends the back sheet of the app's ΗΚΑΙ of that day as a second
//   sheet (`mergeSheets`: styles of both files are folded). The file name is the one of the ΗΚΑΙ, so «Τα χαρτιά της μέρας»,
//   the made-days, the printed state and the automatic refresh see the same paper.
// Does NOT: choose when it is used (`produce` in build.ts does: no own Excel for the ΗΚΑΙ, no `appTpl`), write a file or
//   remember anything.
// Owner layer: main (architecture), `features/exports`. Why: build.ts is large; one call there. It gets the form from core.
// @decision Michael 15/12 (mockup C17): «Αντί για την ΗΚΑΙ της εφαρμογής»; a missing form = the app's ΗΚΑΙ + one warning.
// Covering test: test/pc6d3-produce.test.ts.
import type { ISODate } from '../../../core/lib/dates';
import { headFor, TODAY } from '../../../core/forms/docHead';
import { hkOwnFormOf } from '../../../core/hkai/hkOwnForm';
import { readHkTable } from '../../../core/hkai/hkTableDef';
import type { AppState } from '../../../core/model/state';
import { fileNameOf } from '../../../shared/fileNames';
import { rowsOf } from '../../../shared/reports';
import { hasAppForm } from '../../../shared/unit';
import { sigsSaved, type Sig } from '../../../shared/sigs';
import { tplBuf } from '../../app/paths';
import { fillHkai } from '../../exports';
import { off } from '../../offload';
import { fillReport } from '../../reports';
import { withOffices } from '../reports/officeAnswers';
import { Workbook, mergeSheets } from '../../xlsx';
import { xlsxBuffer } from '../../tplAdapt';
import type { LayoutSheet } from '../../../shared/layout';
import { appFormTpl } from './forms';

/** What the ΗΚΑΙ export gets back, as `produce` answers. */
export interface HkOwnOut {
  name: string;
  data: Buffer;
  warnings: string[];
  layout?: LayoutSheet[];
  sheet?: string;
}

/** The one warning when the form that came out instead of the ΗΚΑΙ is gone. */
export const HK_OWN_GONE = 'Το έντυπο που έβγαινε αντί για την ΗΚΑΙ δεν υπάρχει πια. Βγήκε η ΗΚΑΙ της εφαρμογής.';

/** The sheet of the app's ΗΚΑΙ that is not its front, filled for the day: its file and the name; null when there is none. */
async function backSheet(
  s: AppState,
  date: ISODate,
  sigs: Sig[],
  headId: string,
): Promise<{ data: Buffer; name: string; warnings: string[] } | null> {
  const buf = await xlsxBuffer(appFormTpl('hkai'));
  // one paper: the own form is the unit's, and only the app's back sheet is borrowed (so no ΕΣΣΟ sheets, PD.2c2)
  const opts = { sigs, headId, single: true as const };
  const r = await off('fillHkai', [buf, date, opts], () => fillHkai(buf, s, date, opts), s);
  const wb = await Workbook.open(r.data);
  const name = wb.sheetNames().find((n) => n !== r.sheet);
  return name ? { data: r.data, name, warnings: r.warnings } : null;
}

/**
 * Fills the form `settings.hkaiOwn` points at as the ΗΚΑΙ of `date`.
 * @param sigs signatures for this time only (else the ΗΚΑΙ ones of the settings)
 * @param headId the header of this time only (else the ΗΚΑΙ default)
 * @returns null when there is no such form (missing id, form gone, no readable table, template file missing): the caller
 *   then makes the app's ΗΚΑΙ and says `HK_OWN_GONE`
 */
export async function produceHkOwn(
  s: AppState,
  date: ISODate,
  sigs?: Sig[] | null,
  headId?: string | null,
): Promise<HkOwnOut | null> {
  const form = hkOwnFormOf(s.settings);
  const file = form && (s.settings.reportTpls || []).find((t) => t.id === form.tpl)?.file;
  if (!form || !file) return null;
  let tpl: Buffer;
  try {
    tpl = await tplBuf(file);
  } catch {
    return null;
  }
  const useSigs = sigs ?? sigsSaved(s.settings, 'hkai');
  const head = headFor(s.settings, 'hkai', headId)?.id ?? TODAY;
  const r = { ...form, sigs: useSigs };
  const ids = rowsOf(s, r, date).map((x) => x.id);
  const o = await withOffices(s, r, date, { headId: head });
  const front = await off('fillReport', [tpl, r, ids, date, o], () => fillReport(tpl, s, r, ids, date, o), s);
  const name = fileNameOf(s.settings, 'hkai', date);
  const sheet = front.sheets[0];
  const out = { name, warnings: front.warnings, layout: front.layout, sheet };
  const wantBack = readHkTable(form.hk)?.back === 'app' && hasAppForm(s.settings);
  const back = wantBack ? await backSheet(s, date, useSigs, head) : null;
  if (!back) return { ...out, data: front.data };
  // the back sheet is named as in the app's file; the same name as the front sheet gets «(2)»
  const backName = back.name === sheet ? back.name + ' (2)' : back.name;
  const merge = (): Promise<Buffer> =>
    mergeSheets([front.data, back.data], [[sheet], [back.name]], [[sheet], [backName]]);
  const data = await off(
    'mergeSheets',
    [
      [front.data, back.data],
      [[sheet], [back.name]],
      [[sheet], [backName]],
    ],
    merge,
  );
  return { ...out, data, warnings: [...new Set([...front.warnings, ...back.warnings])] };
}

/**
 * What `produce` asks for a ΗΚΑΙ export that may come out of a form.
 * @returns null when `hkaiOwn` is not set (the app's ΗΚΑΙ, as always); `{ out }` = the file; `{ gone: true }` = it is set but the
 *   form (or its template file) is gone: the caller makes the app's ΗΚΑΙ and adds `HK_OWN_GONE`
 */
export async function tryHkOwn(
  s: AppState,
  date: ISODate,
  sigs?: Sig[] | null,
  headId?: string | null,
): Promise<{ out?: HkOwnOut; gone?: true } | null> {
  if (!s.settings.hkaiOwn) return null;
  const out = await produceHkOwn(s, date, sigs, headId);
  return out ? { out } : { gone: true };
}
