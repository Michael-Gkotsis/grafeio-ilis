// The year of a duty-check sheet that names only its month.
//
// Purpose: `yearProof` (the year the day row or the weekday headings of the sheet tell), `usedDays` (the sheet holds
//   something in a day of a person) and `madeEarly` (an empty sheet of next month, made before the year changed).
// Does NOT: read the month from a text (sheetMonth.ts) or decide which sheets are read (dutyMonths.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/lib, core/model, core/excel-in.
// Why: «ΙΑΝΟΥΑΡΙΟΣ» with no year is every January. Last year's filled sheet taken as this year's brings old duties
//   into the app and writes new ones over them.
// Covering test: test/month-sheet-year.test.ts.
import { addMonths } from '../leaves/months';
import type { ISODate } from '../lib/dates';
import { normGreek } from '../lib/text';
import type { SourceBinding } from '../model/bindings';
import { cellText } from './cellText';
import { dutyDays } from './columns';
import type { CellValue, RawSheet } from './roster';
import { tableRows } from './tableRows';

// weekdays as the sheets write them (0 = Sunday); a single letter can stand for two days
const WEEKDAY: [RegExp, number[]][] = [
  [/^ΔΕ(Υ|ΥΤΕΡΑ)?$|^Δ$/, [1]],
  [/^ΤΡ(Ι|ΙΤΗ)?$/, [2]],
  [/^ΤΕ(Τ|ΤΑΡΤΗ)?$/, [3]],
  [/^Τ$/, [2, 3]],
  [/^ΠΕ(Μ|ΜΠΤΗ)?$/, [4]],
  [/^ΠΑ(Ρ|ΡΑΣΚΕΥΗ)?$/, [5]],
  [/^Π$/, [4, 5]],
  [/^Σ(Α|ΑΒ|ΑΒΒΑΤΟ)?$/, [6]],
  [/^Κ(Υ|ΥΡ|ΥΡΙΑΚΗ)?$/, [0]],
];
const MIN_WEEKDAYS = 7;
const daysOf = (v: CellValue): number[] | null => {
  const t = normGreek(cellText(v)).replace(/[^Α-Ω]/g, '');
  return (t && WEEKDAY.find(([re]) => re.test(t))?.[1]) || null;
};
const shiftYear = (month: string, n: number) => +month.slice(0, 4) + n + month.slice(4);

/** The weekday headings of one row fit the month: at least a week of them, and none says another day. */
function weekdaysFit(row: CellValue[], cols: number[], month: string): boolean {
  const [y, m] = month.split('-').map(Number);
  const len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const told = cols.slice(0, len).flatMap((c, i) => {
    const d = daysOf(row[c]);
    return d ? [d.includes(new Date(Date.UTC(y, m - 1, i + 1)).getUTCDay())] : [];
  });
  return told.length >= MIN_WEEKDAYS && told.every(Boolean);
}

/**
 * The month WITH its year as the sheet itself tells it: real dates in the day row, else weekday headings near the
 * header that fit exactly one of last year, this year or next year.
 * @param base - `YYYY-MM`, the latest such month up to today
 * @returns `YYYY-MM`, or null when the sheet does not tell
 */
export function yearProof(sheet: RawSheet, b: SourceBinding, base: string): string | null {
  const cols = dutyDays(sheet, b);
  if (!cols.length) return null;
  const rows = [b.header - 2, b.header - 1, b.header, b.header + 1].flatMap((r) =>
    sheet.rows[r] ? [sheet.rows[r]] : [],
  );
  const date = rows
    .flatMap((row) => cols.map((c) => row[c]))
    .find((v): v is Date => v instanceof Date && !Number.isNaN(+v) && v.toISOString().slice(5, 7) === base.slice(5));
  if (date) return date.toISOString().slice(0, 7);
  const fits = [-1, 0, 1]
    .map((n) => shiftYear(base, n))
    .filter((month) => rows.some((row) => weekdaysFit(row, cols, month)));
  return fits.length === 1 ? fits[0] : null;
}

/** Whether any person of the sheet has something written in a day (a formula is not something written). */
export function usedDays(sheet: RawSheet, b: SourceBinding): boolean {
  const cols = dutyDays(sheet, b);
  return tableRows(sheet, b.header, b.cols).records.some(({ r }) =>
    cols.some((c) => !sheet.fx?.has(r + ':' + c) && cellText((sheet.rows[r] || [])[c]) !== ''),
  );
}

/**
 * The month of next year that an EMPTY sheet stands for when it is next month at the latest: on 28/12 the empty
 * «ΙΑΝΟΥΑΡΙΟΣ» is the coming one.
 * @param base - `YYYY-MM`, the latest such month up to today
 */
export function madeEarly(sheet: RawSheet, b: SourceBinding, base: string, today: ISODate): string | null {
  const next = shiftYear(base, 1);
  return next <= addMonths(today.slice(0, 8) + '01', 1).slice(0, 7) && !usedDays(sheet, b) ? next : null;
}
