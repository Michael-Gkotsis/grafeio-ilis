// Takes the numbers out of a filled Excel form of an office with no app (L6.3).
//
// Purpose: `takeForm` reads the hidden meta and the visible rows of an opened form, judges them (`planFormTake`), keeps the days in
//   `data/orgs/<id>/sums.json` (the newest take wins for each day) and gives the org file with `last = { at, file, form: true }`.
// Does NOT: open the file (xlTake.ts), move it out of the shared folder (service.ts) or write any answer: an office with no app
//   gets none.
// Owner layer: main (architecture), `features/org`.
// Why: the clerk's cells are never trusted (`readFormRows` checks every number; ΔΙΑΘΕΣΙΜΟΙ is recomputed). A form with no number is
//   `old` and the poll leaves it in the folder: the clerk may still fill it there. The sums are written BEFORE the org file is
//   returned, so a failed write refuses the form and nothing else changes.
// Covering test: test/levels-noapp.test.ts.
import {
  FORM_AVAIL_COL,
  FORM_COLS,
  planFormTake,
  readFormMeta,
  readFormRows,
  takeSums,
  XL_FORM_SHEET,
  type OrgFile,
} from '../../../core/org';
import type { ISODate } from '../../../shared/dates';
import { readSumsFile, writeSumsFile } from '../../shared/facts/sums';
import { FORM_FIRST_ROW } from '../../excelForm';
import { putChild, type TakeResult } from './copyTake';
import { safeId } from './orgDisk';
import type { Hidden } from './xlTake';

const COLS = 'ABCDEF'.slice(0, FORM_COLS.length).split('');

// A date the clerk retyped in Excel is a serial number: the reader gives its digits, so it goes on as a number.
const cellValue = (text: string | null, col: number): string | number | null => {
  if (text === null) return null;
  return col === 0 && /^\d+(\.\d+)?$/.test(text.trim()) ? Number(text) : text;
};

/** The rows under the headings, as `readFormRows` wants them. The formula column is left empty (it is never read). */
async function rowsOf(h: Hidden): Promise<(string | number | null)[][]> {
  const ws = await h.wb.sheet(XL_FORM_SHEET);
  const last = ws.lastRow();
  return Array.from({ length: Math.max(0, last - FORM_FIRST_ROW + 1) }, (_, i) =>
    COLS.map((c, k) => (k === FORM_AVAIL_COL ? null : cellValue(ws.get(c + (FORM_FIRST_ROW + i)), k))),
  );
}

/**
 * Takes one form. `at` = 'YYYY-MM-DDTHH:MM:SS' of the take, `today` = the day of the app (a day after it is refused).
 * Refused (never throws): not a form, a form for another office, an office that is not on the list of offices with no app.
 */
export async function takeForm(
  dataDir: string,
  org: OrgFile,
  h: Hidden,
  file: string,
  at: string,
  today: ISODate,
): Promise<TakeResult> {
  const m = readFormMeta(h.cells);
  if (!m.ok) return { ok: false, error: m.error };
  if (!h.wb.hasSheet(XL_FORM_SHEET))
    return { ok: false, error: 'Το έντυπο δεν έχει το φύλλο «' + XL_FORM_SHEET + '».' };
  const plan = planFormTake(org, m.meta, readFormRows(m.meta, await rowsOf(h), today), file, at);
  if (!plan.ok) return plan;
  const id = plan.child.id;
  if (!safeId(id)) return { ok: false, error: 'Το γραφείο δεν έχει σωστό αναγνωριστικό.' };
  const facts = {
    office: plan.child.name,
    at,
    kind: plan.status === 'new' ? ('form' as const) : ('formEmpty' as const),
  };
  if (plan.status === 'old') return { ok: true, status: 'old', org, text: plan.text, facts };
  try {
    writeSumsFile(dataDir, id, takeSums(readSumsFile(dataDir, id), plan.days, at, file));
  } catch (e) {
    return {
      ok: false,
      error: 'Δεν γράφτηκαν τα νούμερα του ' + plan.child.name + ': ' + (e instanceof Error ? e.message : String(e)),
    };
  }
  return { ok: true, status: 'new', org: putChild(org, id, () => plan.child), text: plan.text, facts };
}
