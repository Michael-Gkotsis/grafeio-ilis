// The percentages in the table on the screen, and as columns of their own for the Excel and a form.
//
// Purpose: `withPct(grid, answer)` puts each percentage next to (or in place of) its number; `expandPct(grid)` = the
//   grid with «<name> %» as a column of its own.
// Does NOT: compute (the answer has the numbers) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: the screen, the Excel and the form must say the same percentage.
// Covering test: test/tableview-percent-out.test.ts.
import {
  diffText,
  fmtCell,
  pctHead,
  pctSentence,
  type ColDef,
  type ColText,
  type PctAnswer,
  type PctCell,
  type TableAnswer,
  type TableDef,
} from '../../../../core/tableview';
import type { GCell, GCol, GEnd, GRow, Grid } from './gridTypes';

const text = (v: number | null): string => fmtCell(v, 1, false, true);

/** The cell of a column that shows only the percentage: the list behind it stays the one of the number. */
const alone = (c: GCell, v: number | null): GCell => ({
  value: v,
  text: text(v),
  zero: v === 0,
  press: c.press,
  dec: 1,
});

/** A cell with its percentage. A cell with words or with no number keeps no percentage text. */
function beside(c: GCell, p: PctCell | undefined): GCell {
  const v = p?.v ?? null;
  const has = typeof c.value === 'number';
  return { ...c, pct: { value: has ? v : null, text: has ? text(v) : '', quiet: !has || c.value === 0 } };
}

/** The cell `c` of a column with the percentages `p`, from the line `at`. */
const cellWith = (c: GCell, p: PctAnswer, at: PctCell | undefined): GCell =>
  p.show === 'pct' ? (at ? alone(c, at.v) : c) : beside(c, at);

/** «+1,2 μον.»: the difference of two percentages. */
function diffCell(c: GCell, p: PctAnswer): GCell {
  const v = p.diff ?? null;
  const points = { value: v, text: diffText(v, 1, true) };
  if (p.show === 'pct') return { ...c, ...points, zero: v === 0 };
  return { ...c, pct: { ...points, quiet: false } };
}

/** Puts the percentages of `a` into the cells of `g`. */
export function withPct(g: Grid, a: TableAnswer): Grid {
  const byCol = g.cols.map((c) => a.pct?.[c.id]);
  if (!byCol.some(Boolean)) return g;
  const cells = (l: GCell[], at: (p: PctAnswer) => PctCell | undefined): GCell[] =>
    l.map((c, i) => {
      const p = byCol[i];
      return p ? cellWith(c, p, at(p)) : c;
    });
  const rows = (l: GRow[]) => l.map((r) => ({ ...r, cells: cells(r.cells, (p) => p.rows[r.key]) }));
  const ends = (l: GEnd[]) => l.map((e) => ({ ...e, cells: cells(e.cells, (p) => p.ends[e.key as never]) }));
  return {
    ...g,
    cols: g.cols.map((c, i): GCol => (byCol[i] ? { ...c, pct: byCol[i]!.show } : c)),
    rows: rows(g.rows),
    ...(g.mine ? { mine: g.mine.map((r) => ({ ...r, cells: cells(r.cells, (p) => p.own[r.key]) })) } : {}),
    ends: ends(g.ends),
    ...(g.diff ? { diff: g.diff.map((c, i) => (byCol[i] ? diffCell(c, byCol[i]!) : c)) } : {}),
  };
}

/** The number of the percentage as a cell of its own («—» when there is none; a word cell stays empty). */
function ownCell({ pct, ...c }: GCell): GCell {
  return {
    value: pct?.value ?? null,
    text: pct?.text ?? '',
    zero: pct?.value === 0,
    press: false,
    dec: 1,
    ...(c.asText || pct?.text.endsWith('μον.') ? { asText: true as const } : {}),
  };
}

/**
 * The columns of `g` as the Excel and a form take them: a column with both has «<name> %» after it, a column with only
 * the percentage is named so. A grid with no percentage is returned as it is.
 */
export function expandPct(g: Grid): Grid {
  if (!g.cols.some((c) => c.pct)) return g;
  const cells = (l: GCell[]): GCell[] =>
    l.flatMap((c, i) => {
      if (g.cols[i].pct !== 'both') return [c];
      const { pct: _pct, ...number } = c;
      return [number, ownCell(c)];
    });
  const line = <T extends { cells: GCell[] }>(x: T): T => ({ ...x, cells: cells(x.cells) });
  const cols = g.cols.flatMap((c): GCol[] => {
    const { pct, ...plain } = c;
    if (!pct) return [plain];
    if (pct === 'pct') return [{ ...plain, name: pctHead(c.name) }];
    const { sorted: _sorted, ...rest } = plain;
    return [plain, { ...rest, id: c.id + '%', name: pctHead(c.name), first: false }];
  });
  // a heading of a section stretches over the columns that were added
  let at = 0;
  const sections = g.sections.map((s) => {
    const span = g.cols.slice(at, at + s.span).reduce((n, c) => n + (c.pct === 'both' ? 2 : 1), 0);
    at += s.span;
    return { ...s, span };
  });
  return {
    ...g,
    sections,
    cols,
    rows: g.rows.map(line),
    ...(g.mine ? { mine: g.mine.map(line) } : {}),
    ends: g.ends.map(line),
    ...(g.diff ? { diff: cells(g.diff) } : {}),
  };
}

/** The number of the answer at a row or closing line. */
export function numberAt(def: TableDef, a: TableAnswer, col: string, key: string): number | null {
  const line = a.rows.find((r) => r.key === key) ?? a.ends.find((e) => e.key === key);
  const v = line?.cells[def.cols.indexOf(col)];
  return typeof v === 'number' ? v : null;
}

/** The part «Ποσοστό» of «Τι σημαίνει»: what it is of, with the numbers of the line `key`. */
export function pctPart(x: {
  def: TableDef;
  answer: TableAnswer;
  col: ColDef;
  key: string;
  texts: ColText[];
}): { head: string; text: string } | undefined {
  const p = x.answer.pct?.[x.col.id];
  if (!p) return undefined;
  const cell = p.rows[x.key] ?? p.ends[x.key as never];
  const n = numberAt(x.def, x.answer, x.col.id, x.key);
  const sum =
    n !== null && cell && cell.v !== null && cell.den !== null
      ? ': ' + fmtCell(n, x.col.dec) + ' ÷ ' + fmtCell(cell.den, x.col.dec) + ' = ' + text(cell.v)
      : '';
  return { head: 'Ποσοστό', text: pctSentence(p.of, x.texts) + sum + '.' };
}
