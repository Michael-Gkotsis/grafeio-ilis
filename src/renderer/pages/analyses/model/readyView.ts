// The two tables of a ready analysis that are not a question: the strength of the offices and the freshness of their data.
//
// Purpose: `strengthTable(lines, today)` (Γραφείο | Δύναμη | Απόντες | Κωλυόμενοι | Διαθέσιμοι | Στοιχεία της, and a total
//   with more than one office), `freshnessTable(lines, today)` (the day of the data of each office), `ownLine` (the line of
//   the office on the screen) and `orgLines` (the lines of `orgRows`).
// Does NOT: read a copy or ask main (useReady.ts does), or change `core/org/unitSum.ts`: the words come from there.
// Owner layer: renderer/pages/analyses. Why: the same rule as the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ»: «⚠ 05/12» when the newest package
//   is older than today, «Χωρίς στοιχεία» for an office with no copy; the office itself has its numbers of today.
// Covering test: test/analyses-ready.test.ts.
import { dm, dmy, type ISODate } from '../../../../core/lib/dates';
import { WITH_CADRE } from '../../../../core/analytics/withCadre';
import { officeRow, sumRows, type OfficeRow } from '../../../../core/org';
import type { AppState } from '../../../../shared/domain';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import type { PlainTable } from './sheetOf';

/** One office of the table: its numbers (null = no copy) and the ISO day of its data (null = none). */
export interface OfficeLine {
  name: string;
  row: OfficeRow | null;
  day: ISODate | null;
}

/** The words of an office with no copy. */
export const NO_COPY = 'Χωρίς στοιχεία';

/** The office on the screen (the own one, or a copy that is shown): its numbers of today. */
export const ownLine = (name: string, state: AppState, today: ISODate): OfficeLine => ({
  name,
  row: officeRow(state, today),
  day: today,
});
/** The lines of `orgRows`: the day of the newest package of each office. */
export const orgLines = (rows: OrgRowLine[]): OfficeLine[] =>
  rows.map((r) => ({ name: r.office.name, row: r.row, day: r.last ? (r.last.at.slice(0, 10) as ISODate) : null }));

/** «05/12/2026» for today, «⚠ 05/12» for an older day, '' for none. */
const dayWord = (day: ISODate | null, today: ISODate): string => (!day ? '' : day >= today ? dmy(day) : '⚠ ' + dm(day));

/** The table «Δύναμη ανά γραφείο»; the total row only when two or more offices have numbers. */
export function strengthTable(lines: OfficeLine[], today: ISODate): PlainTable {
  const rows = lines.map((l) =>
    l.row
      ? [l.name, l.row.total, l.row.apo, l.row.kol, l.row.avail, dayWord(l.day, today)]
      : [l.name, NO_COPY, '', '', '', dayWord(l.day, today)],
  );
  const has = lines.flatMap((l) => (l.row ? [l.row] : []));
  const s = sumRows(has);
  return {
    heads: ['Γραφείο', 'Δύναμη' + WITH_CADRE, 'Απόντες' + WITH_CADRE, 'Κωλυόμενοι' + WITH_CADRE, 'Διαθέσιμοι' + WITH_CADRE, 'Στοιχεία της'],
    rows,
    ...(has.length > 1 ? { total: ['Σύνολο', s.total, s.apo, s.kol, s.avail, ''] } : {}),
  };
}

/** The table «Στοιχεία κάθε γραφείου»: the day of the data and whether it is today's. */
export function freshnessTable(lines: OfficeLine[], today: ISODate): PlainTable {
  const state = (l: OfficeLine): string =>
    !l.row || !l.day ? NO_COPY : l.day >= today ? 'Σημερινά' : '⚠ Παλιά στοιχεία';
  return {
    heads: ['Γραφείο', 'Στοιχεία της', 'Κατάσταση'],
    rows: lines.map((l) => [l.name, l.day ? dmy(l.day) : '—', state(l)]),
  };
}
