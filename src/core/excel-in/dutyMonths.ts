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

/** A month sheet to read or write, with the saved binding moved onto it and its own month. */
export interface MonthSheet {
  sheet: RawSheet;
  b: SourceBinding;
  /** `YYYY-MM` */
  month: string;
}
/** A month sheet that is not used: `layout` = other columns, `same` = another sheet already has its month. */
export interface SkippedSheet {
  name: string;
  why: 'layout' | 'same';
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

const list = (names: string[]) => names.join(', ');
/**
 * The sentences of the result of a reading of several sheets.
 * @param read - names of the sheets that were read (the saved one too)
 * @param skipped - month sheets that were not read
 * @param n - duties that passed
 * @returns «Διαβάστηκαν τα φύλλα ΝΟΕΜΒΡΙΟΣ, ΔΕΚΕΜΒΡΙΟΣ: 5 υπηρεσίες.» when more than one sheet was read, and one sentence
 *   for the skipped sheets; empty when the file has only the saved sheet
 */
export function readSheetsText(read: string[], skipped: SkippedSheet[], n: number): string {
  const layout = skipped.filter((x) => x.why === 'layout').map((x) => x.name);
  const same = skipped.filter((x) => x.why === 'same').map((x) => x.name);
  const parts = [
    read.length > 1 ? 'Διαβάστηκαν τα φύλλα ' + list(read) + ': ' + n + (n === 1 ? ' υπηρεσία.' : ' υπηρεσίες.') : '',
    layout.length === 1
      ? 'Δεν διαβάστηκε το φύλλο ' + layout[0] + ': δεν έχει τις ίδιες στήλες.'
      : layout.length
        ? 'Δεν διαβάστηκαν τα φύλλα ' + list(layout) + ': δεν έχουν τις ίδιες στήλες.'
        : '',
    same.length === 1
      ? 'Δεν διαβάστηκε το φύλλο ' + same[0] + ': ο μήνας του υπάρχει ήδη σε άλλο φύλλο.'
      : same.length
        ? 'Δεν διαβάστηκαν τα φύλλα ' + list(same) + ': ο μήνας τους υπάρχει ήδη σε άλλο φύλλο.'
        : '',
  ];
  return parts.filter(Boolean).join(' ');
}
