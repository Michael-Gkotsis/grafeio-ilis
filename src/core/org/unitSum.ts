// The table of the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» of one day: the numbers of the offices below, in the words of the paper.
//
// Purpose: `unitSumTable` (title, heading row, one row per office, the «ΣΥΝΟΛΟ» row), `unitSumWord` (the word of the
//   first column by the level of the offices), `unitSumStale` (the sentences for the offices whose newest package is older
//   than the day).
// Does NOT: read a copy, write Excel or decide the look (main/excelUnitSum.ts does).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the cells are pure, so every rule (word by level, total, an office with no copy, capitals, ordinals) has a test
//   without ExcelJS.
// @decision Michael 15/12: a unit or a brigade gets one paper with the numbers of the offices below it; an office with no
//   copy says «ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ» and is not in the total.
// Covering test: test/levels-paper.test.ts.
import { dm, dmy, type ISODate } from '../lib/dates';
import { upperOrd } from '../lib/text';
import { sumRows, type OfficeRow } from './sums';
import { articleAcc, sumPaperWord, tierRow, type Tiered } from './tiers';
import type { ChildOffice } from './types';

/** One office below with its numbers of the day (`row` null = no copy) and its newest package. */
export interface UnitSumLine {
  office: ChildOffice;
  /** The numbers of the line; with offices below (`sub`) the sum over its whole subtree (L5.4). */
  row: OfficeRow | null;
  last?: { at: string; file: string };
  /** L5.4: its own numbers, only on a line with offices below; the stale sentence of that office reads this. */
  own?: OfficeRow | null;
  /** L5.4: the offices one step below, to name the late ones at any depth (the table keeps one row per direct child). */
  sub?: UnitSumLine[];
  /** The line of the own office: its data are live, so it never gets a stale sentence. */
  self?: true;
}

/** A cell of the table: text, or a number. */
export type SumCell = string | number;

/** One row of the paper. `noData` = no copy: the cells after the name hold only the words «ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ». */
export interface UnitSumRow {
  cells: SumCell[];
  noData: boolean;
}

/** The table: the title, the headings, a row per office, and the total row (null when no office has numbers). */
export interface UnitSumTable {
  title: string;
  heads: string[];
  rows: UnitSumRow[];
  total: SumCell[] | null;
}

/** The words of an office with no copy. */
export const NO_DATA = 'ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ';

/** «ΛΟΧΟΣ» when every office below is a company, «ΜΟΝΑΔΑ» when every one is a unit (the paper word of the one tier), else «ΓΡΑΦΕΙΟ» (also with no office). */
export const unitSumWord = (offices: readonly Tiered[]): string => sumPaperWord(offices);

/** The name of a masculine office (a company) as the object of «τον»: «3ος Λόχος» -> «3ο Λόχο». A name of another tier stays as typed. */
const objectOf = (o: ChildOffice): string =>
  tierRow(o).gender === 'm' ? o.name.replace(/ος(?![\p{L}])/gu, 'ο').replace(/ΟΣ(?![\p{L}])/gu, 'Ο') : o.name;

/** The numbers of a row in the order of the columns: ΔΥΝΑΜΗ, ΑΠΟΝΤΕΣ, ΚΩΛΥΟΜΕΝΟΙ, ΔΙΑΘΕΣΙΜΟΙ, ΥΠΗΡΕΣΙΑ. */
const nums = (r: OfficeRow): number[] => [r.total, r.apo, r.kol, r.avail, r.guardsN];

/** The day of the newest package as dd/mm/yyyy; empty when no package came. */
const lastDay = (l: UnitSumLine): string => (l.last ? dmy(l.last.at.slice(0, 10)) : '');

/**
 * The table of the paper for `date`, one row per line in the order given (the order of the org file).
 * @param lines the offices below; `row` null = no copy
 * @param date the day of the numbers (ISO)
 */
export function unitSumTable(lines: UnitSumLine[], date: ISODate): UnitSumTable {
  const rows = lines.map((l, i): UnitSumRow => {
    const name = upperOrd(l.office.name);
    const day = lastDay(l);
    if (!l.row) return { cells: [i + 1, name, NO_DATA, '', '', '', '', day], noData: true };
    return { cells: [i + 1, name, ...nums(l.row), day], noData: false };
  });
  const has = lines.flatMap((l) => (l.row ? [l.row] : []));
  return {
    title: 'ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ ΤΗΣ ' + dmy(date),
    heads: [
      'Α/Α',
      unitSumWord(lines.map((l) => l.office)),
      'ΔΥΝΑΜΗ',
      'ΑΠΟΝΤΕΣ',
      'ΚΩΛΥΟΜΕΝΟΙ',
      'ΔΙΑΘΕΣΙΜΟΙ',
      'ΥΠΗΡΕΣΙΑ',
      'ΣΤΟΙΧΕΙΑ ΤΗΣ',
    ],
    rows,
    total: has.length ? ['', 'ΣΥΝΟΛΟ', ...nums(sumRows(has)), ''] : null,
  };
}

/**
 * One sentence for each office whose newest package is older than the day: «Για τον 3ο Λόχο τα νούμερα είναι της 05/12.».
 * An office with no copy has no numbers, so it gets no sentence (its row says «ΧΩΡΙΣ ΣΤΟΙΧΕΙΑ»).
 * @param date the day of the paper (ISO)
 */
export function unitSumStale(lines: UnitSumLine[], date: ISODate, parent?: ChildOffice): string[] {
  return lines.flatMap((l) => {
    // L5.4: a line with offices below judges its OWN copy by `own`; the late ones below follow, with the office they are under
    const here = !l.self && (l.own !== undefined ? l.own : l.row) && l.last ? staleOne(l, date, parent) : [];
    return [...here, ...unitSumStale(l.sub ?? [], date, l.office)];
  });
}

/** The sentence of one office whose newest package is older than `date`; an office below a child says which child: «Για την 2η Διμοιρία (1ος Λόχος) …». */
function staleOne(l: UnitSumLine, date: ISODate, parent?: ChildOffice): string[] {
  const day = (l.last?.at ?? '').slice(0, 10);
  if (day >= date) return [];
  return [
    'Για ' +
      articleAcc(tierRow(l.office).gender) +
      ' ' +
      objectOf(l.office) +
      (parent ? ' (' + parent.name + ')' : '') +
      ' τα νούμερα είναι της ' +
      dm(day) +
      '.',
  ];
}
