// The ΗΚΑΙ rows of the people whose rank counts in the other group (PR 3, «Μετρά ως»).
//
// Purpose: `withMovedRows` (the rows and numbers that the writer of the app's form and the screen picture use: a row moves to the
//   other group, or a second row of the same name comes there with the moved people only).
// Does NOT: decide the group (core/people/rankSide.ts), count the moved people (`hkaiCounts`, `Hkai.moved`), write the paper (main `shared/forms/hkaiMoved.ts`) or touch a unit's
//   own ΗΚΑΙ Excel (its totals are formulas of that file).
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: @decision Michael 22/12. Without a moved person the same objects come back, so every byte of the form stays.
// Covering test: test/ranks-side.test.ts.
import type { HkWho, HkaiRow } from '../duty/hkaiCount';
import type { UserLists } from '../model/lists';
import type { HkRows } from '../people/hkRows';
import { isMoved } from '../people/rankSide';
import { minusRow } from './hkGuestRows';

const SECOND = '\u2063';
const GONE = '\u2064';
/** The internal key of the second row of the same name. */
export const secondKey = (row: string): string => row + SECOND;
/** The ΗΚΑΙ row name of an internal key (the key itself for every other row). */
export const baseRow = (key: string): string => key.split(SECOND)[0];

/**
 * The row of the form that counts a person, for the columns that count by row (PC.6b): the second row of the same name
 * when he is moved and `R` has one, else his ΗΚΑΙ row.
 */
export function paperRowOf(lists: UserLists | undefined, R: HkRows): (w: HkWho) => string {
  const rows = new Set([...R.off, ...R.nco]);
  return (w) => (rows.has(secondKey(w.row)) && isMoved(lists, w) ? secondKey(w.row) : w.row);
}

/** A row that left its place: `key` = the row, `mark` = the name its old line has in `paper`. */
export interface GoneRow {
  key: string;
  mark: string;
}

/** What `withMovedRows` gives. */
export interface MovedRows {
  /** The rows in their new order, second rows included: what is counted and shown. */
  R: HkRows;
  /** `R` with a mark in the old place of each row that left: the line the form already has stays there, to be hidden. */
  paper: HkRows;
  rank: Record<string, HkaiRow>;
  gone: GoneRow[];
  /** The rows that are new in their place: their names are always written. */
  alone: string[];
}

/**
 * Moves the rows of the form: with nobody left the row itself goes to the other group, else a second row of the same name
 * goes there with the moved people. Officers → first of the οπλίτες, οπλίτες → last of the officers. No `moved` = `R` and
 * `rank` themselves.
 * @see test/ranks-side.test.ts
 */
export function withMovedRows(R: HkRows, rank: Record<string, HkaiRow>, moved?: Record<string, HkaiRow>): MovedRows {
  if (!moved) return { R, paper: R, rank, gone: [], alone: [] };
  const out: Record<string, HkaiRow> = { ...rank };
  const gone: GoneRow[] = [];
  /** Takes the moved people of one group: the keys that arrive in the other group. */
  const leave = (rows: string[]): string[] =>
    rows.flatMap((row) => {
      const m = moved[row];
      if (!m) return [];
      if (rank[row].n - m.n <= 0) {
        gone.push({ key: row, mark: GONE + row });
        return [row];
      }
      out[row] = minusRow(rank[row], m);
      out[secondKey(row)] = m;
      return [secondKey(row)];
    });
  const down = leave(R.off);
  const up = leave(R.nco);
  const left = new Set(gone.map((g) => g.key));
  const stay = (rows: string[]) => rows.filter((r) => !left.has(r));
  const marked = (rows: string[]) => rows.map((r) => (left.has(r) ? GONE + r : r));
  const alone = [...down, ...up];
  const own = new Set([...R.own, ...alone]);
  return {
    R: { off: [...stay(R.off), ...up], nco: [...down, ...stay(R.nco)], civ: R.civ, own },
    paper: { off: [...marked(R.off), ...up], nco: [...down, ...marked(R.nco)], civ: R.civ, own },
    rank: out,
    gone,
    alone,
  };
}
