// The month of a duty-check sheet.
//
// Purpose: `monthOf` (a month from a text), `sheetMonth` (from the titles or the name of a sheet) and `bindingMonth`
//   (the month of a binding).
// Does NOT: read the duty check itself (dutyCheckIn.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/lib, core/model,
//   core/excel-in/cellText.
// Why: the monthly grid has only day numbers; the month comes from its title («ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΕΠΤΕΜΒΡΙΟΥ 2026»)
//   or, if the title has none, from what the user chose. Used by the reader and by the writer, so it sits apart from
//   both.
// Covering tests: test/duties-import.test.ts, test/sources.test.ts, test/month-sheet-year.test.ts.
import type { ISODate } from '../lib/dates';
import { normGreek } from '../lib/text';
import type { RawSheet } from './roster';
import type { SourceBinding } from '../model/bindings';
import { cellText } from './cellText';
import { madeEarly, yearProof } from './sheetYear';

/** The month of a duty-check sheet: from the title, otherwise the one the user chose when reading. */
export const bindingMonth = (sheet: RawSheet, b: SourceBinding, today: ISODate) =>
  sheetMonth(sheet, b, today) || b.month || null;
const MONTHS = ['ΙΑΝ', 'ΦΕΒ', 'ΜΑΡ', 'ΑΠΡ', 'ΜΑΙ', 'ΙΟΥΝ', 'ΙΟΥΛ', 'ΑΥΓ', 'ΣΕΠ', 'ΟΚΤ', 'ΝΟΕ', 'ΔΕΚ'];
/**
 * A month from a text: «ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΕΠΤΕΜΒΡΙΟΥ 2026» → 2026-09. Without a year: the latest such month up to
 * `today`.
 */
export function monthOf(text: string, today: ISODate): string | null {
  const t = normGreek(text).replace(/[^Α-ΩA-Z0-9]+/g, ' ');
  const i = MONTHS.findIndex((m) => new RegExp('(^| )' + m + '[Α-Ω]*( |$)').test(t));
  if (i < 0) return null;
  const y = /(20\d\d)/.exec(t);
  const cy = +today.slice(0, 4);
  const year = y ? +y[1] : i + 1 > +today.slice(5, 7) ? cy - 1 : cy;
  return year + '-' + String(i + 1).padStart(2, '0');
}
const YEAR = /20\d\d/;
/** The first title up to 4 rows above the header that says a month, else the name; a name with a year wins over a title without. */
function monthText(sheet: RawSheet, header: number, today: ISODate): string | null {
  const rows = [1, 2, 3, 4].flatMap((n) => (header - n >= 0 ? [sheet.rows[header - n] || []] : []));
  const title = rows.flatMap((row) => row.map(cellText)).find((t) => monthOf(t, today));
  const named = monthOf(sheet.name, today) ? sheet.name : null;
  if (!title) return named;
  return !YEAR.test(title) && named && YEAR.test(named) && monthOf(named, today) === monthOf(title, today)
    ? named
    : title;
}
/**
 * The month of a duty-check sheet and whether its YEAR is told by the sheet (a title or name with a year, dates or
 * weekday headings). With no year told: the latest such month up to `today`, but an empty sheet of next month is the
 * coming one.
 */
export function sheetMonthInfo(
  sheet: RawSheet,
  b: SourceBinding,
  today: ISODate,
): { month: string; told: boolean } | null {
  const text = monthText(sheet, b.header, today);
  const base = text && monthOf(text, today);
  if (!base) return null;
  if (YEAR.test(text)) return { month: base, told: true };
  const proof = yearProof(sheet, b, base);
  if (proof) return { month: proof, told: true };
  return { month: madeEarly(sheet, b, base, today) || base, told: false };
}
/** `sheetMonthInfo` without the «told» answer. */
export const sheetMonth = (sheet: RawSheet, b: SourceBinding, today: ISODate): string | null =>
  sheetMonthInfo(sheet, b, today)?.month || null;
