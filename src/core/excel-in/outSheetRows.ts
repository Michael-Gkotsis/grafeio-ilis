// The rows that are already on the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ»: whose they are and which the app may change.
//
// Purpose: `returnedMen` (the rows of men who are back in the strength: which to empty, which to name in a warning),
//   `newRemarks` (a man who left again gets the new reason and day) and the marks `out:<id>:<text>` that the app keeps in
//   the `keys` of the roster: the remarks it wrote for him.
// Does NOT: add rows (outsideMove.ts) or write a file.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: the sheet is the user's. A row is emptied only when the app wrote it or it is clearly that man (ΑΣΜ and name) and
//   it holds nothing the user added; a remark is changed only when the text there is one the app writes.
// Covering test: test/roster-out-sheet-return.test.ts.
import { dmy } from '../lib/dates';
import { normGreek, upper } from '../lib/text';
import { fullName, type Person } from '../model/person';
import type { AppState } from '../model/state';
import { cellText } from './cellText';
import type { RawSheet } from './roster';
import type { TableRow } from './tableRows';

const MARK = 'out:';

/** The remarks the app wrote on the sheet, by man. */
export const outMarks = (keys: string[]): Map<number, string> =>
  new Map(
    keys
      .filter((k) => k.startsWith(MARK))
      .map((k) => {
        const [, id, ...text] = k.split(':');
        return [Number(id), text.join(':')];
      }),
  );

/** One mark, as it is kept in `keys`. */
export const outMark = (id: number, text: string): string => MARK + id + ':' + text;

/** The table of the sheet: its rows, the columns the app writes and the rows of its columns. */
export interface OutTable {
  sheet: RawSheet;
  cols: Record<string, number>;
  /** The columns of `cols` that the app writes, and the Α/Α column (not content of the user). */
  own: number[];
  records: TableRow[];
}

const text = (v: unknown) => normGreek(cellText(v as never)).trim();
/** The same man: surname and name, and neither ΑΣΜ nor father's name says another. */
export const isMan = (v: TableRow['v'], p: Person): boolean => {
  const differs = (a: unknown, b: string) => !!text(a) && !!text(b) && text(a) !== text(b);
  return (
    text(v.last) === text(p.last) &&
    text(v.first) === text(p.first) &&
    !differs(v.asm, p.asm) &&
    !differs(v.father, p.father)
  );
};

/** The remarks the app writes for each of his departures. */
const appTexts = (p: Person): string[] =>
  (p.moves || [])
    .filter((m) => m.dir === 'out')
    .flatMap((m) => [m.why, m.where ? m.why + ': ' + m.where : m.why].map((w) => text(upper(w) + ' ' + dmy(m.on))));

/** True when the text of a remarks cell is one the app wrote for him. */
export const wroteRemark = (cell: unknown, p: Person, mark: string | undefined): boolean =>
  (mark !== undefined && text(cell) === text(mark)) || appTexts(p).includes(text(cell));

/** A man in the strength who has left it before (or for whom the app wrote a row). */
const hasBeenOut = (p: Person, marks: Map<number, string>) =>
  p.active && (marks.has(p.id) || !!p.moves?.some((m) => m.dir === 'out' && m.done !== false));

export interface Returned {
  /** The cells to empty (rows and columns count from 0). */
  clear: { r: number; c: number }[];
  /** The men whose row is emptied. */
  ids: number[];
  warn: string[];
}

/** The rows of men who are back in the strength. */
export function returnedMen(t: OutTable, s: AppState, marks: Map<number, string>): Returned {
  const out: Returned = { clear: [], ids: [], warn: [] };
  const back = s.people.filter((p) => hasBeenOut(p, marks));
  if (!back.length) return out;
  for (const { r, v } of t.records) {
    const p = back.find((x) => isMan(v, x));
    // a namesake who is out of the strength now: the row may be his
    if (!p || s.people.some((x) => !x.active && isMan(v, x))) continue;
    const row = t.sheet.rows[r] || [];
    const sure = marks.has(p.id) || (!!text(p.asm) && text(v.asm) === text(p.asm));
    const userText = row.some((x, c) => !t.own.includes(c) && !t.sheet.fx?.has(r + ':' + c) && text(x));
    const remark = t.cols.remarks == null ? '' : text(row[t.cols.remarks]);
    if (sure && !userText && (!remark || wroteRemark(remark, p, marks.get(p.id)))) {
      out.ids.push(p.id);
      const filled = Object.entries(t.cols).filter(([k, c]) => k !== 'aa' && text(row[c]));
      out.clear.push(...filled.map(([, c]) => ({ r, c })));
    } else
      out.warn.push(
        'Στο φύλλο «' +
          t.sheet.name +
          '» μένει η γραμμή: ' +
          fullName(p) +
          ', που είναι πάλι σε δύναμη. Αν γύρισε, σβήσε τη γραμμή με το χέρι.',
      );
  }
  return out;
}

/**
 * The men out of the strength who have a row already: the new reason and day where the app wrote the old ones (a text of
 * the user stays), and the marks of the rows that say what the app writes.
 */
export function newRemarks(
  t: OutTable,
  men: Person[],
  remarkOf: (p: Person) => string,
  marks: Map<number, string>,
): { cells: { r: number; c: number; v: string }[]; marks: Map<number, string> } {
  const out = { cells: [] as { r: number; c: number; v: string }[], marks: new Map<number, string>() };
  const c = t.cols.remarks;
  for (const p of men) {
    const rows = t.records.filter((x) => isMan(x.v, p));
    const mark = marks.get(p.id);
    if (mark !== undefined) out.marks.set(p.id, mark);
    if (c == null || rows.length !== 1 || men.some((x) => x.id !== p.id && isMan(rows[0].v, x))) continue;
    const now = (t.sheet.rows[rows[0].r] || [])[c];
    const want = remarkOf(p);
    if (!want) continue;
    if (text(now) === text(want)) out.marks.set(p.id, want);
    else if (text(now) && wroteRemark(now, p, mark)) {
      out.cells.push({ r: rows[0].r, c, v: want });
      out.marks.set(p.id, want);
    }
  }
  return out;
}
