// The columns of percentages on a paper of Έντυπα: «Number» and «<name> %».
//
// Purpose: `withPctText` = the texts of the table with one more column for each column that shows both, and the
//   percentage in place of a column that shows only it.
// Does NOT: compute (the answer has the percentages) or lay out the paper.
// Owner layer: core/tableview/percent (pure). Why: the paper must say what the screen says.
// Covering test: test/tableview-percent-out.test.ts.
import { diffText, fmtCell } from '../fmt';
import type { TableAnswer } from '../types';
import type { PctCell } from './types';

export interface PctLine {
  key: string;
  texts: string[];
}
interface Text<L> {
  rows: L[];
  mine: L[];
  ends: L[];
}
export interface PctText<L> {
  names: string[];
  parts: Text<L>;
  diff?: string[];
}

/** The text of one percentage; a number with no percentage (a yes/no of a word column) stays empty. */
export const pctText = (c: PctCell | undefined): string => (c ? fmtCell(c.v, 1, false, true) : '');

/**
 * @param ids - the column id of each column of `names` (a split repeats it: only the first one is a percentage)
 * @param heads - the heading of the percentages of each column of `names` (`pctHead`)
 * @param diff - the «Διαφορά» of a comparison of two, as texts
 */
export function withPctText<L extends PctLine>(
  answer: TableAnswer,
  ids: string[],
  names: string[],
  heads: string[],
  parts: Text<L>,
  diff?: string[],
): PctText<L> {
  const spec = ids.map((id, i) => (ids.indexOf(id) === i ? answer.pct?.[id] : undefined));
  const each = <T>(list: T[], at: (i: number) => T): T[] =>
    list.flatMap((v, i) => {
      const s = spec[i];
      if (!s) return [v];
      return s.show === 'both' ? [v, at(i)] : [at(i)];
    });
  const line =
    (part: 'rows' | 'ends' | 'own') =>
    (l: L): L => ({
      ...l,
      texts: each(l.texts, (i) => pctText(spec[i]![part][l.key as never])),
    });
  return {
    names: each(names, (i) => heads[i]),
    parts: {
      rows: parts.rows.map(line('rows')),
      mine: parts.mine.map(line('own')),
      ends: parts.ends.map(line('ends')),
    },
    ...(diff ? { diff: each(diff, (i) => diffText(spec[i]!.diff ?? null, 1, true)) } : {}),
  };
}
