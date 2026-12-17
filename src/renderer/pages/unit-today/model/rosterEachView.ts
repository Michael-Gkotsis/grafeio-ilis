// The rows and words of the dialog «Δυναμολόγιο ανά λόχο» (office levels, L2.4).
//
// Purpose: `eachRows` (one row per office below: ticked at start when it has a copy), `eachTitle`, `eachLine`,
//   `filesLine` (the names of the files main will write, the first one + «…» when there are many), `saveWord`.
// Does NOT: call the api, read the clock or draw anything.
// Owner layer: renderer/pages/unit-today. Why: every word and rule has a test without a render.
// Covering test: test/levels-lists.test.ts.
import { dmy, type ISODate } from '../../../../core/lib/dates';
import { eachWord, rosterEachName } from '../../../../core/org';
import type { Settings } from '../../../../core/model/settings';
import type { OrgRowLine } from '../../../../shared/ipc/org';

/** One office of the dialog. `copy` = a copy exists (else the row is disabled). `at` = the day of its newest package (dd/mm). */
export interface EachRow {
  id: string;
  name: string;
  copy: boolean;
  at: string;
}

/** The rows in the order of the org file. */
export const eachRows = (lines: OrgRowLine[]): EachRow[] =>
  lines
    // L6.3: an office with no app has no copy, so no Δυναμολόγιο; L6.6: unless it sent a list of soldiers
    .filter((l) => !l.office.noApp || !!l.office.last?.list)
    .map((l) => ({
      id: l.office.id,
      name: l.office.name,
      copy: l.office.noApp ? true : l.row !== null,
      at: l.last ? l.last.at.slice(8, 10) + '/' + l.last.at.slice(5, 7) : '',
    }));

/** «Δυναμολόγιο ανά λόχο» (the word follows the level of the offices below). */
export const eachTitle = (lines: OrgRowLine[]): string => 'Δυναμολόγιο ανά ' + eachWord(lines.map((l) => l.office));

/** The explaining line of the dialog. */
export const eachLine = (lines: OrgRowLine[]): string =>
  'Το ίδιο Δυναμολόγιο που βγάζει κάθε ' +
  eachWord(lines.map((l) => l.office)) +
  ', από το αντίγραφό του. Ένα αρχείο για κάθε ' +
  eachWord(lines.map((l) => l.office)) +
  '.';

/** «Αρχεία: «…», «…»»; with more than two the first one and «…». Empty with nothing ticked. */
export function filesLine(names: string[]): string {
  if (!names.length) return '';
  const shown = names.length > 2 ? [names[0], '…'] : names;
  return 'Αρχεία: ' + shown.map((n) => (n === '…' ? n : '«' + n + '»')).join(', ');
}

/** The names the files will have (the settings of the own office stand for the settings of each copy, which main reads). */
export const eachNames = (
  settings: Pick<Settings, 'fileNames'>,
  rows: EachRow[],
  ids: string[],
  date: ISODate,
): string[] => rows.filter((r) => ids.includes(r.id)).map((r) => rosterEachName(settings, r.name, date));

/** The main button: «Αποθήκευση 2 αρχείων». */
export const saveWord = (n: number): string => 'Αποθήκευση ' + n + (n === 1 ? ' αρχείου' : ' αρχείων');

/** The line under a day: «Μέρα 09/12/2026». */
export const dayLine = (date: ISODate): string => 'Μέρα ' + dmy(date);
