// Many month sheets in one duty-check file (PR 2.20b, sim P-022).
//
// Purpose: `otherMonthSheets` finds the sheets of a duty-check file that are a month (by the sheet name, the rule of
//   `bindingForPick` and `dutyFacts`) and share the layout of the saved sheet; `mergeDutyPlans` joins the plans of
//   several sheets into one reading; `readSheetsText` is the sentence of the result.
// Does NOT: read or write a file, plan a sheet (dutyCheckIn.ts, dutyCheckBack.ts) or change the binding: the saved
//   sheet stays the fallback and is never listed here.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/lib, core/model, core/excel-in.
// Why: one file usually has a sheet per month; the sergeant should not change «Φύλλο» by hand every month. The sheets
//   of one file share the columns of the saved binding; a sheet that does not fit is skipped and named, never guessed.
//   A day goes to the sheet of ITS month: `planDutiesWrite` already writes only the days of the month of its sheet.
// Covering test: test/pr220b-month-sheets.test.ts.
import type { ISODate } from '../lib/dates';
import type { SourceBinding } from '../model/bindings';
import { dutyDays } from './columns';
import type { DutiesPlan } from './dutyCheckIn';
import type { RawSheet } from './roster';
import { monthOf, sheetMonth } from './sheetMonth';
import { tableRows } from './tableRows';
import type { SkippedSheet } from './dutyMonthsText';

export { readSheetsText, type SkippedSheet } from './dutyMonthsText';

/** A month sheet to read or write, with the saved binding moved onto it and its own month. */
export interface MonthSheet {
  sheet: RawSheet;
  b: SourceBinding;
  /** `YYYY-MM` */
  month: string;
}

const MIN_DAYS = 28;
/**
 * Whether a sheet has the layout of the saved binding: the day columns (from the saved column of the 1st) and at least
 * one row with a name in the saved name columns.
 * @param sheet - a sheet of the file
 * @param b - the saved binding (header row and columns)
 */
export const layoutFits = (sheet: RawSheet, b: SourceBinding): boolean =>
  dutyDays(sheet, b).length >= MIN_DAYS && tableRows(sheet, b.header, b.cols).records.length > 0;

/**
 * The other month sheets of the file, each with the saved binding on it. A sheet is a month when its NAME says one
 * (`monthOf`); its month comes from its titles, else its name (`sheetMonth`). The saved sheet is never in the answer,
 * and neither is a month older than the saved sheet's (the unit's history: reading it would change the duty counts).
 * @param sheets - every sheet of the file
 * @param b - the saved binding
 * @param today - ISODate (a name with no year means the latest such month up to today)
 * @param savedMonth - `YYYY-MM` of the saved sheet; another sheet with the same month is skipped
 * @returns `use` in file order, and `skipped` (month sheets only: other sheets are not named)
 */
export function otherMonthSheets(
  sheets: RawSheet[],
  b: SourceBinding,
  today: ISODate,
  savedMonth: string | null,
): { use: MonthSheet[]; skipped: SkippedSheet[] } {
  const seen = new Set<string>(savedMonth ? [savedMonth] : []);
  const out: { use: MonthSheet[]; skipped: SkippedSheet[] } = { use: [], skipped: [] };
  for (const sheet of sheets) {
    if (sheet.name === b.sheet || !monthOf(sheet.name, today)) continue;
    const month = sheetMonth(sheet, b.header, today);
    // an older month than the saved sheet is the unit's history: never read or written (it would change the counts)
    if (month && savedMonth && month < savedMonth) continue;
    if (!month || !layoutFits(sheet, b)) out.skipped.push({ name: sheet.name, why: 'layout' });
    else if (seen.has(month)) out.skipped.push({ name: sheet.name, why: 'same' });
    else {
      seen.add(month);
      out.use.push({ sheet, b: { ...b, sheet: sheet.name, month }, month });
    }
  }
  return out;
}

/**
 * One reading from the plans of several sheets (the saved sheet first): days in date order, the counts added, the people
 * of the first plan (the choices of the dialog are rows of that sheet). A warning of another sheet starts with its name.
 * @param plans - the plan of the saved sheet, then of the other sheets with their names
 */
export function mergeDutyPlans(first: DutiesPlan, others: { name: string; plan: DutiesPlan }[]): DutiesPlan {
  if (!others.length) return first;
  const all = [first, ...others.map((x) => x.plan)];
  const warn = [
    ...(first.warn || []),
    ...others.flatMap((x) => (x.plan.warn || []).map((t) => 'Φύλλο ' + x.name + ': ' + t)),
  ];
  return {
    ...first,
    days: all.flatMap((p) => p.days).sort((a, c) => (a.date < c.date ? -1 : a.date > c.date ? 1 : 0)),
    changes: all.reduce((n, p) => n + p.changes, 0),
    same: all.reduce((n, p) => n + p.same, 0),
    errors: all.flatMap((p) => p.errors),
    future: all.flatMap((p) => p.future),
    noRow: [...new Set(all.flatMap((p) => p.noRow))],
    keys: [...new Set(all.flatMap((p) => p.keys))],
    unknown: [...new Set(all.flatMap((p) => p.unknown))],
    ...(warn.length ? { warn } : {}),
  };
}
