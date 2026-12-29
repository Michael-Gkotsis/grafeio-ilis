// Men out of the strength in the linked roster: the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» of the same file (PR 2.3, P-238).
//
// Purpose: `outSheetOf` (which sheet of the file is the «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» one), `outRemark` (the text of the remarks cell:
//   reason and date), `planOutSheet` (the cells that put the men who are out of the strength on that sheet) and `outStayWarn`
//   (the sentence when the file has no such sheet).
// Does NOT: delete a row of the main sheet (personnelBack.ts does), write a file (main/unitWrite.ts does) or read a sheet
//   into the app (roster.ts does).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: the app took a man out of the strength and the unit's Excel kept him on the main sheet with the others (the file said
//   184, the app 173). He leaves the main sheet and is written here, with the reason and the day he left; a man who is already
//   on this sheet (by ΑΣΜ, else name) is never written twice.
// Covering test: test/pr23-linked-excel.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { normGreek } from '../lib/text';
import { OUT_NOTE, fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { leftAsGuest } from '../esso/guestRoster';
import { hostedOf } from '../esso/guests';
import { bestFor } from './tableFind';
import { makeMatcher } from './peopleMatch';
import type { RawSheet } from './roster';
import { tableRows } from './tableRows';
import { personVals } from './peopleSnap';
import { rankCell, type WVal } from './writeCells';

/** A cell of ANOTHER sheet of the file (rows and columns count from 0). */
export interface OtherCell {
  sheet: string;
  r: number;
  c: number;
  v: WVal;
  /** A row whose look the new row takes (the last man of the table), when there is one. */
  tpl?: number;
}

/** True for a man who is out of the strength by the app's own note («Εκτός δύναμης: <reason>»). */
export const isOutNow = (p: Person): boolean => !p.active && p.notes.startsWith(OUT_NOTE);

/** The sheet of the file that holds the men out of the strength (its name starts with ΕΚΤΟΣ), not the main one. */
export const outSheetOf = (names: string[], main: string): string | undefined =>
  names.find((n) => n !== main && /^ΕΚΤΟΣ/.test(normGreek(n)));

/** The day he left: the last `out` move, else `outOn`; undefined when the app does not know it. */
export const outDayOf = (p: Person): ISODate | undefined => {
  const mv = [...(p.moves || [])].reverse().find((m) => m.dir === 'out');
  return mv?.on || p.outOn;
};

/**
 * The remarks of a man on the sheet: the reason from his note and the day, «ΑΠΟΛΥΣΗ 26/01/2027». The day is not added
 * twice (the reader brings the whole remark back as the reason).
 * @returns '' when the app knows neither
 */
export function outRemark(p: Person): string {
  const why = (p.outWhy || p.notes.slice(OUT_NOTE.length).replace(/^[:\s]+/, '')).trim();
  const day = outDayOf(p);
  const date = day ? dmy(day) : '';
  if (!date || why.includes(date)) return why;
  return [why, date].filter(Boolean).join(' ');
}

/** «N άτομα εκτός δύναμης μένουν στο φύλλο «…»»: the file has no sheet for them, so they are not taken off the main one. */
export const outStayWarn = (n: number, main: string): string =>
  n +
  (n === 1 ? ' άτομο εκτός δύναμης μένει' : ' άτομα εκτός δύναμης μένουν') +
  ' στο φύλλο «' +
  main +
  '». Φτιάξε στο αρχείο ένα φύλλο «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» και θα περάσουν εκεί.';

// the columns the app writes for a man out of the strength, in the order of the table
const KEYS = ['rank', 'origin', 'spec', 'last', 'first', 'father', 'asm', 'phone', 'room'] as const;

/**
 * The cells that put the men out of the strength on the sheet `sheet` (the one `outSheetOf` found). A man who has a row
 * there already is left as he is. New rows go in one under the other after the last row of the table, by name. The
 * ΑΣΜ and the phone are text. A guest of a hosted ΕΣΣΟ goes there only when the main sheet had a row for him.
 * @param hadRow the men whose row leaves the main sheet now
 * @returns the cells, and how many men were written; `warn` when the table of the sheet cannot be found
 */
export function planOutSheet(
  sheet: RawSheet,
  s: AppState,
  hadRow: readonly number[] = [],
): { cells: OtherCell[]; n: number; warn?: string } {
  const men = s.people.filter(
    (p) => isOutNow(p) && (hadRow.includes(p.id) || !(leftAsGuest(p) || hostedOf(s.settings, p))),
  );
  if (!men.length) return { cells: [], n: 0 };
  const hit = bestFor('outside', [sheet]);
  if (!hit || hit.cols.last == null || hit.cols.first == null)
    return {
      cells: [],
      n: 0,
      warn: 'Δεν βρέθηκαν οι στήλες του φύλλου «' + sheet.name + '»: δεν γράφτηκαν οι εκτός δύναμης.',
    };
  const b = { cols: hit.cols, header: hit.header };
  const scan = tableRows(sheet, hit.header, hit.cols);
  const match = makeMatcher(s.people);
  const there = new Set<number>();
  for (const { v } of scan.records) {
    const m = match(v);
    if (m.pid != null) there.add(m.pid);
    for (const a of m.alts || []) there.add(a.id);
  }
  const todo = men.filter((p) => !there.has(p.id)).sort((x, y) => fullName(x).localeCompare(fullName(y), 'el'));
  const last = scan.records.length ? scan.records[scan.records.length - 1].r : hit.header;
  const cells: OtherCell[] = [];
  for (const [i, p] of todo.entries()) {
    const r = last + 1 + i;
    const cur = personVals(p);
    const put = (k: string, v: WVal) => {
      if (hit.cols[k] != null && v != null && v !== '')
        cells.push({ sheet: sheet.name, r, c: hit.cols[k], v, ...(scan.records.length ? { tpl: last } : {}) });
    };
    for (const k of KEYS) put(k, k === 'rank' ? rankCell(p, b) : k === 'room' && cur.room ? Number(cur.room) : cur[k]);
    put('remarks', outRemark(p));
  }
  return { cells, n: todo.length };
}
