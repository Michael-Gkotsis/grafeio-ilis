// The paper shape of a table with time: the steps of a split as columns, a mean with one decimal.
//
// Purpose: `spread` = the answer and its columns with one more column for each step, right after the split column.
// Does NOT: write text (paper.ts).
// Owner layer: core/tableview (pure). Why: the writer of the paper knows only plain columns.
// Covering test: test/tableview-time.test.ts.
import type { CellV, ColText, TableAnswer } from './types';

interface Spread {
  answer: TableAnswer;
  cols: ColText[];
  /** The column ids, one for each column of the answer. */
  ids: string[];
}

/** A mean over days is written with one decimal. */
const averagedDec = (c: ColText, id: string, averaged: string[] | undefined): ColText =>
  averaged?.includes(id) ? { ...c, dec: c.dec || 1 } : c;

/** The steps of a split as plain columns. An answer with no split only gets the decimals of its means. */
export function spread(a: TableAnswer, known: ColText[], ids: string[]): Spread {
  const cols = known.map((c, i) => averagedDec(c, ids[i], a.averaged));
  const { split } = a;
  const at = split ? ids.indexOf(split.col) : -1;
  if (!split || at < 0) return { answer: a, cols, ids };
  const into = <T>(list: T[], more: T[]): T[] => [...list.slice(0, at + 1), ...more, ...list.slice(at + 1)];
  const blank = split.heads.map((): CellV => null);
  return {
    ids: into(
      ids,
      split.heads.map(() => split.col),
    ),
    cols: into(
      cols,
      split.heads.map((h) => ({ ...cols[at], name: [h.label, h.sub].filter(Boolean).join(' ') })),
    ),
    answer: {
      ...a,
      rows: a.rows.map((r) => ({ ...r, cells: into(r.cells, split.rows[r.key] ?? blank) })),
      ends: a.ends.map((e) => ({ ...e, cells: into(e.cells, split.ends[e.key] ?? blank) })),
      // a row of the user has its own numbers for each step, and each cell says how it is written
      ...(a.ownRows && {
        ownRows: a.ownRows.map((r) => ({
          ...r,
          cells: into(r.cells, split.own?.[r.id] ?? blank) as (number | null)[],
          fmt: into(
            r.fmt,
            split.heads.map(() => r.fmt[at]),
          ),
        })),
      }),
    },
  };
}
