// The value words ({date}, {ly}…) of the text cells of a filled Έντυπο.
//
// Purpose: `wordsFor` fills the words of a template text for the right day: `{ΗΜΕΡΟΜΗΝΙΑ ΠΙΝΑΚΑ N}` = the day of table N
//   (as 26 ΟΚΤ 26, moved here from reports.ts as it was), and a table 2, 3… title gets the day of THAT table (its own
//   «Για ποια μέρα»), any other text the day of the form.
// Does NOT: know the other Greek tags ({ΗΜΕΡΟΜΗΝΙΑ}, TAG_RE: reports.ts), write a cell, or find the title of the 1st table
//   (it is only text of the template, so it gets the day of the form).
// Owner layer: main (a thin step over core/forms/textWords.ts).
// Why: `fillSheet` in reports.ts is over the function-size ratchet, so the new step lives here.
// Covering test: test/pc1-words.test.ts.
import { hkDate, type ISODate } from '../core/lib/dates';
import type { RepTable } from '../core/model/reportTypes';
import type { AppState } from '../core/model/state';
import { fillWords } from '../core/forms/textWords';

/**
 * `text` with its value words filled for day `d`, or for the day of the table whose title it holds.
 * @param more the tables 2, 3… of the form (`Report.more`)
 * @param tabs the day of every table, the 1st first (so `more[i]` is `tabs[i + 1]`)
 */
export function wordsFor(text0: string, s: AppState, d: ISODate, more: RepTable[], tabs: { day?: ISODate }[]): string {
  if (!text0.includes('{')) return text0;
  // {ΗΜΕΡΟΜΗΝΙΑ ΠΙΝΑΚΑ} (of the 1st table) or {ΗΜΕΡΟΜΗΝΙΑ ΠΙΝΑΚΑ 2}: the day of the table, as 26 ΟΚΤ 26
  const text = text0.replace(/\{\s*ΗΜΕΡΟΜΗΝΙΑ\s+ΠΙΝΑΚΑ(?:\s+(\d+))?\s*\}/gi, (_m, n?: string) =>
    hkDate(tabs[Math.max(0, Math.min(tabs.length, Number(n || 1)) - 1)]?.day || d),
  );
  const own = more.findIndex((t) => t.title?.trim() && text.includes(t.title.trim()));
  return fillWords(text, (own >= 0 && tabs[own + 1]?.day) || d, s);
}
